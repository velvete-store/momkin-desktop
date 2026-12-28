# Momkin desktop (Tauri 2) - 1.1.341

**Own repository since OC_11288 P3:** `velvete-store/momkin-desktop` (public).
Desktop tags use `desktop-v<VERSION>` on the same version line as the web product.
The Beta is built on all three runners from `.github/workflows/desktop.yml` on a
`desktop-v*` tag: Windows MSI + NSIS setup, macOS universal .dmg, Linux AppImage
+ .deb. It is linked from `https://momkin.ly/desktop`. Every installer is
unsigned and there is no auto-update.

## The desktop is the product (OC_11308 P0.1)

The native window loads the **real Momkin web app** (`https://momkin.ly/app`).
Workspaces, the one-chip composer menu, tiers, effort, swarm, attachments,
vault, turns, history, settings, support, feedback and the memory panel are the
web product itself - nothing is reimplemented in a parallel local UI. The
shell adds only native capabilities through the scoped Tauri bridge:

- **Device-code sign-in** (`DesktopAuthCard` inside the real `/auth` route):
  one code, no password field in the window, approval in the browser, tokens in
  the OS keychain (`ly.momkin.desktop` / `session`). The refresh credential
  never crosses to the page; the web app receives short-lived access tokens
  through `desktop_session_refresh` before React mounts and on 401 rotation.
- **Folder in context + side preview** (`DesktopLocalPane`, opened from the
  composer's folder chip): choose a folder, the shell creates
  `momkin-workspace/{projects,assets,exports,notes,.momkin}` inside it, lists
  and previews local text/image files with line numbers. Rust `resolve_inside`
  refuses absolute paths, traversal and escaping links; preview is browser-only
  and never enters model context.
- **Permissions asked where the work happens** (`DesktopComposerSurface` +
  `permissions.rs`): outside reads/writes, commands and tool installs create a
  pending ask naming the exact path/command, shown above the composer; allow
  once, allow for this session and deny are real, revocable and logged. The
  tools/log/catalogue dialog remains reachable.
- **Native local memory** (`memory.rs`): a durable, owner-scoped knowledge
  graph (entities, active-voice relations, atomic observations, search, delete
  cascade, hard caps) written atomically under the app data dir, keyed by the
  signed-in account id. It mirrors the account's typed facts from
  `/v1/profile/memories` and exposes the write/recall/correct/delete protocol
  to the real app's memory panel. Method credit: the MCP reference memory
  server (`@modelcontextprotocol/server-memory` 2.2.4, "Knowledge Graph Memory
  Server"), studied for its entity/relation/observation protocol; no source
  code copied.
- **Native chrome, not 1990s chrome**: OS title bar, no File/View/Help menu
  bar, tray Open/Quit, deep links stay in the shell's control.
- **Native feel, not native vanity** (OC_11309 P1): WebView2 zoom hotkeys and
  browser accelerator keys are disabled (`zoom_hotkeys_enabled(false)`,
  `browser_accelerator_keys(false)`), clipboard access is enabled for the real
  edit menu, and HTML5 drag/drop is handed to the page so a dropped file
  outside a real drop zone never navigates the window. The web app adds the
  desktop-only layer (`html[data-desktop-shell]`): chrome is not selectable,
  scroll containers are bounded, pointer focus paints no ring while keyboard
  focus keeps the one ring, real context menus replace the browser menu, and
  platform shortcuts (Ctrl/Cmd+B, Ctrl/Cmd+, Ctrl/Cmd+1..3, Alt+Left/Right)
  are owned by the app.

Bridge access is granted by `src-tauri/capabilities/default.json` ONLY to
`https://momkin.ly` and `https://www.momkin.ly`, with `allow-*` permissions
generated from the app command manifest in `build.rs`. A browser has none of
these controls (`useDesktopSession().available` is false without the bridge).

**Desktop-only built-in tools (OC_11341 P1.2):** the pre-loaded catalogue
includes **Voice Changer** (`voice-changer`, `built_in: true`, probe reports
`found: true / built-in`). Its native command `voice_disguise` accepts only
workspace-relative WAV paths (absolute paths, traversal and escaping symlinks
refused), runs the embedded prototype script (`tools/voice-changer/voice_disguise.py`,
adopted from `agents_reports/voice_test` + `r29_voice_disguise.py`) with the
system Python (`parselmouth` + `numpy`) and `ffmpeg`, and writes the result
inside the same workspace folder. Presets: `deeper` (-1.8 st, formant 0.92),
`lighter` (+1.5 st, formant 1.07), `distinct` (-2.6 st, formant 0.89). The web
app has no bridge to this command, so it is desktop-only by construction.

**Payments (OC_11322 P1 - Payment-Opens-In-The-Browser):** a hosted payment
URL returned by the API is handed to the reader's system browser through the
scoped `open_external_url` command, never loaded in the app webview. The Rust
validator accepts only https on the exact Momkin hosts or the exact payment
gateway hosts; the capability remote-origin allowlist stays Momkin-only. The
payment return URL carries `desktop=1`; the web return page hands the reader
back through the registered `momkin://app/settings?tab=plan&payment=return`
deep link (cold launches open directly on that target) so the normal
`payment=return` order settlement runs inside the authenticated desktop app.

## Build and test

```bash
python scripts/check_version.py
python scripts/check_desktop_authorities.py --web-root ../momkin-11308-build
cargo test --manifest-path src-tauri/Cargo.toml
cargo build --release --manifest-path src-tauri/Cargo.toml
```

Live proof lives in the web repo: `scripts/oc11308_desktop_live_proof.py`
(OS window captures + live signed-in real-app parity + native folder/preview/
permission/memory checks). `MOMKIN_API_BASE` / `MOMKIN_WEB_BASE` remain
dev-only overrides; shipped defaults are `https://api.momkin.ly/v1` and
`https://momkin.ly`.

## Release flow (three-platform Beta)

1. Bump `VERSION`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` and the
   root package entry in `src-tauri/Cargo.lock` together; `python scripts/check_version.py`.
2. Commit, push `main`, and push tag `desktop-v<VERSION>` on the release commit.
3. The tag runs `.github/workflows/desktop.yml` on windows-latest (MSI + NSIS),
   macos-latest (universal .dmg) and ubuntu-22.04 (AppImage + .deb). Each runner
   calls `scripts/build_beta.py`: version check, `cargo test`, Tauri build with
   `--no-sign`, honest beta filenames, `.sha256` sidecars and a per-runner manifest.
   The publish job verifies every installer with `scripts/assemble_manifest.py`,
   writes `build_manifest.json` and attaches all of it to a prerelease.
4. The web page `https://momkin.ly/desktop` detects the visitor's OS and offers the
   matching beta installer first.

Nothing is signed on any platform, and auto-update is not built. Windows shows
SmartScreen (More info -> Run anyway); macOS blocks unsigned apps until you
right-click Open or allow it in Privacy & Security; Linux AppImage needs
`chmod +x` and the .deb installs through the package manager. Signing and
auto-update remain deliberate later work, not faked here.
