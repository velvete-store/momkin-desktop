# Momkin desktop (Tauri 2) - 1.1.355

**Repository:** `velvete-store/momkin-desktop` (public). Desktop tags use `desktop-v<VERSION>` on the same version line as the web product. The labelled beta is built on three runners from `.github/workflows/desktop.yml` on a `desktop-v*` tag: Windows MSI + NSIS setup, macOS universal `.dmg`, Linux AppImage + `.deb`.

The desktop shell is the **real Momkin web app** (`https://momkin.ly/app`) in a native window, plus a small set of native capabilities. It is not a second UI: workspaces, composer, tiers, effort, swarm, attachments, Vault, turns, history, settings, support, feedback and memory panels are the web product itself.

## Repository structure

| Path | What it is |
|---|---|
| `ui/index.html` | Minimal shell document loaded into the Tauri webview; the real app is loaded from `https://momkin.ly/app`. |
| `src-tauri/src/main.rs` | Tauri entry point and commands: device-code auth, keychain session, workspace folder/preview, permissions, tool catalogue/actions, voice, updater, deep links. |
| `src-tauri/src/memory.rs` | Owner-scoped local knowledge graph (entities, relations, observations), atomic persistence and search. |
| `src-tauri/src/permissions.rs` | Permission store: ask/allow-once/allow-session/deny, revoke, audit log and modes. |
| `src-tauri/src/voice.rs` | Native Voice Changer command wrapper (workspace-relative WAV input/output, presets). |
| `src-tauri/build.rs` | Build script: generates the app command manifest and `allow-*` permissions for the bridge. |
| `src-tauri/capabilities/default.json` | The one Tauri capability file: remote URL allowlist (Momkin origins only) and command permissions. |
| `src-tauri/tauri.conf.json` | Product identity (`ly.momkin.desktop`), version, bundle icons, updater pubkey and rolling manifest endpoint. |
| `src-tauri/Cargo.toml`, `Cargo.lock` | Rust dependencies and pinned lock; version mirrors `VERSION`. |
| `tool-catalogue.json` | Pre-loaded external tools/skills catalogue with install commands, probe names, licences and risk classes. |
| `tools/voice-changer/` | Bundled Voice Changer prototype (`voice_disguise.py`), presets, samples and README. |
| `scripts/check_version.py` | Asserts `VERSION`, `Cargo.toml`, `tauri.conf.json` and the root package entry in `Cargo.lock` agree. |
| `scripts/check_desktop_authorities.py` | Cross-checks desktop authorities against the web repo. |
| `scripts/build_beta.py` | The shared local/CI build recipe: version check, `cargo test`, Tauri build with `--no-sign`, beta names, `.sha256` sidecars, updater signature and per-runner manifest. |
| `scripts/assemble_manifest.py`, `scripts/make_updater_manifest.py` | Assemble one release manifest and the rolling `latest.json` from signed updater artifacts. |
| `.github/workflows/desktop.yml` | Three-platform build and publish workflow (prerelease + rolling updater release). |
| `probes/` | Desktop probe scripts and check inputs. |
| `dist/` | Local build output (ignored by git). |

## How it loads the product

- The window loads the production web app from `https://momkin.ly/app` (defaults: `MOMKIN_WEB_BASE=https://momkin.ly`, `MOMKIN_API_BASE=https://api.momkin.ly/v1`; overrides are dev-only).
- **The desktop is an app, not a browser (1.1.355):** the webview only ever renders `/app` and its in-app routes. Top-level navigation (`on_navigation`) and the in-app route guard hand any public page (pricing, landing, legal, download, checkout) to the SYSTEM browser and keep the app window on `/app`. Upgrade inside the app opens the system browser at `/checkout?plan=..&months=3&desktop=1` with plan and duration already chosen (the page checkout itself, never a marketing page); the browser return leg still deep-links back to the app to settle. Auth and phone-verification render in place under `/app`.
- **Device-code sign-in:** the web app shows a code, the reader approves it in a browser, and the desktop receives the session. The refresh credential lives in the OS keychain under `ly.momkin.desktop` / `session`; it never crosses to the page. Short-lived access tokens are handed to the web app through `desktop_session_refresh` before React mounts and on 401 rotation.
- **Payments** open in the system browser through the validated `open_external_url` command (Momkin hosts and the exact payment gateway hosts only). The payment return URL carries `desktop=1`; the web return page uses the registered `momkin://app/settings?tab=plan&payment=return` deep link so settlement happens in the authenticated desktop app.
- **Shell chrome:** OS title bar, no File/View/Help menu bar, tray Open/Quit, native context menus, zoom/browser accelerator keys disabled, HTML5 drag/drop handed to the page, and `html[data-desktop-shell]` styling for the desktop-only layer.

## Native capabilities and permission model

The bridge is granted only to the Momkin origins (`https://momkin.ly`, `https://www.momkin.ly`) in `src-tauri/capabilities/default.json`. Every command is generated into `src-tauri/permissions/autogenerated/` from the Rust command manifest; an ordinary browser has none of these capabilities.

- **Local workspace folder:** `workspace_choose/set/list/status/read/write/note/preview` operate inside `momkin-workspace/{projects,assets,exports,notes,.momkin}` under the folder the reader chose. Rust `resolve_inside` refuses absolute paths, traversal and escaping links. Preview is browser-only and never sent to the model.
- **External reads/writes, commands, installs:** `workspace_read_external`, `workspace_write_external`, `run_command`, `install_tool`, `smart_inspect` and `smart_plan` return a pending permission ask when needed. The reader sees the exact path/command above the composer and chooses allow once, allow for this session or deny. Approvals are revocable and logged (`permission_state`, `permission_respond`, `permission_revoke`, `permission_log`, `mode_get/set`).
- **Native local memory:** `memory_*` commands persist an owner-scoped knowledge graph on the app data directory keyed by the signed-in account id, mirroring the account's facts from `/v1/profile/memories` (`memory_sync_account`) and exposing read/create/search/delete/clear operations. Hard caps and delete-cascade are enforced.
- **Safe external links:** `open_external_url` accepts only HTTPS Momkin or exact payment-gateway hosts.
- **Signed auto-update:** `update_check`, `update_install` and `update_restart` use `tauri-plugin-updater`.

## Built-in tools

- **Voice Changer (`voice-changer`, `built_in: true`):** the native `voice_disguise` command accepts only workspace-relative WAV paths (absolute paths, traversal and escaping symlinks refused), runs `tools/voice-changer/voice_disguise.py` with the system Python (`parselmouth` + `numpy`) and `ffmpeg`, and writes the result inside the same workspace folder. Presets: `deeper` (-1.8 st, formant 0.92), `lighter` (+1.5 st, formant 1.07), `distinct` (-2.6 st, formant 0.89). The web app has no bridge to this command, so it is desktop-only by construction.
- **Catalogue tools:** `tool-catalogue.json` pre-loads common tools (Git, Node, Python, FFmpeg, HandBrake, yt-dlp, ImageMagick, Inkscape, LibreOffice, Pandoc, etc.) with official obtain commands, probe binaries and licence metadata. `catalogue_list`, `smart_catalogue_search`, `smart_inspect` and `install_tool` expose them; nothing installs or runs without the permission flow.

## Build, test and sign

Prerequisites: Rust/Cargo (stable), Node.js 22+, Python 3, and the platform Tauri prerequisites. On Linux the CI installs `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `libssl-dev`, `build-essential`, `libgtk-3-dev` and `file`. Tauri CLI is fetched with `npx @tauri-apps/cli@2`.

```bash
python scripts/check_version.py
cargo test --manifest-path src-tauri/Cargo.toml
python scripts/build_beta.py                 # version check + cargo test + Tauri beta build + sidecars
python scripts/check_desktop_authorities.py   # when the sibling web repo is available
```

`build_beta.py` builds with `--no-sign` on purpose: **OS installers are unsigned** (no Windows Authenticode certificate, no Apple Developer ID/notarisation). Windows therefore shows SmartScreen ("More info -> Run anyway"); macOS Gatekeeper requires right-click Open or allowing in Privacy & Security; Linux AppImage needs `chmod +x` and the `.deb` installs through the package manager.

Updater artifacts are signed separately with Momkin's own free **minisign** keypair via `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (never in the repo). The public key is pinned in `src-tauri/tauri.conf.json`. If the signing env is absent locally, `build_beta.py` prints `UPDATER_SIGN_SKIPPED`; CI provides the secret on tagged builds.

## Auto-update (built)

Auto-update **is built** for the beta channel:

- `tauri-plugin-updater` reads the fixed rolling manifest URL `https://github.com/velvete-store/momkin-desktop/releases/download/desktop-updater/latest.json`.
- On launch the shell calls `update_check`; a new beta is offered as a calm notice. Nothing downloads, installs or restarts until the reader presses **Install update**; **Later** hides it for the session.
- `scripts/make_updater_manifest.py` writes `latest.json` only if every platform signature exists; the workflow uploads it to the rolling `desktop-updater` release. Platform keys: `windows-x86_64`, `darwin-x86_64`, `darwin-aarch64`, `linux-x86_64`.
- The Windows update path was proven on the 1.1.328 release (1.1.327 -> 1.1.328); the update package is verified with the minisign public key before install.

## Release flow

1. Bump `VERSION`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` and the root package entry in `src-tauri/Cargo.lock`; run `python scripts/check_version.py`.
2. Commit, push `main`, and push tag `desktop-v<VERSION>` on the release commit.
3. The tag runs `.github/workflows/desktop.yml`: Windows (`msi,nsis`), macOS universal (`app,dmg`), Linux (`appimage,deb`). Each runner runs `scripts/build_beta.py`; the publish job verifies files, assembles the manifest, creates/updates the prerelease `desktop-v<VERSION>` and uploads `latest.json` to `desktop-updater`.
4. The web page `https://momkin.ly/desktop` detects the visitor's OS and offers that platform's beta installer.

## What is not built yet / known gaps

- **OS code signing and notarisation** are not built: Windows Authenticode and Apple Developer Program membership + notarisation are paid owner actions. The unsigned beta warning remains.
- **Stable channel split** is not built; there is one labelled beta channel and one rolling `latest.json`.
- **macOS/Linux launch verification** is not equal to Windows: CI builds the installers and the Windows installed-exe path has the deeper local proof; macOS and Linux installers are built but not launched/verified on real hardware here.
- **CSP is `null`** in `tauri.conf.json`, and `permission_respond` is reachable from the allowed web origin; tightening CSP / moving permission decisions to a native-only surface is a future hardening item (see web repo `docs/OC_11337_P3_SURFACES.md` and `docs/OC_11320_P2_DESKTOP_GAPS.md`).
- **Voice Changer dependencies are system-provided:** Python 3 + `parselmouth` + `numpy` + `ffmpeg`; RVC voice conversion is not built.
- **Native built-in auto-execution gap:** the web app has the `desktop_builtin` agent tool and the shell has `voice_disguise`, but automatic invocation of a desktop built-in from a chat turn is not wired end to end; the explicit UI/action path is the proven one.
- **Other OS-specific probes:** the packaged installers are beta software; keep a copy of important workspace files.
