# Momkin desktop (Tauri 2) - 1.1.303

**Own repository since OC_11288 P3.** Desktop releases use their own
`desktop-v<VERSION>` tag independently of web releases.

Momkin desktop is a calm, native shell around the Momkin account, a local
workspace folder the app may read and write (confined by construction), and one
persistent side Tools pane for files, preview, permissions and the catalogue.

## What it is (OC 1.1.303 P1)

- **Device-code browser sign-in.** First launch shows only the sign-in card:
  "Sign in with your browser", a short human code (`ABCD-EFGH`, 10-minute TTL,
  single use) and a button to open `https://momkin.ly/device`. The browser
  opens the approval page, the reader signs in normally and sees the SAME code,
  then approves. The app polls, receives its own access/refresh tokens ONCE and
  stores them in the OS keychain (`keyring`; Windows Credential Manager target
  `session.ly.momkin.desktop`). Tokens never touch localStorage or logs; no
  password is ever typed into the desktop app.
- **Native chrome, not 1990s chrome.** The OS draws the title bar; there is NO
  File / View / Help menu bar. Commands live in the in-window chrome and the
  `Ctrl/Cmd+K` palette.
- **Sign-in first, folder in context.** No folder dialog is shown before the
  reader knows where they are. Choosing a workspace folder is asked in context
  when the reader opens Code, and the choice is remembered for the next run.
- **One Tools area.** Assistant and Code have their own places in the sidebar;
  every other tool lives behind ONE Tools entry in the persistent right pane
  with a compact segmented strip: Files, Preview, Terminal (permissions /
  commands / visible log), Catalogue.
- **Native side preview.** Tabs keyed by workspace path, code/text renderer
  with line numbers (`user-select: none` gutter, copy excludes numbers), wrap
  toggle per tab, reload preserving scroll, bounded 1 MiB reads, images
  (PNG/JPEG/GIF/WebP/BMP/ICO) inline; preview is browser-only and never enters
  model context. Scope of the first version: code/text/markdown source/images;
  HTML sandbox and PDF renderer are not built yet (stated, not faked).
- **Density follows the pointer.** Fine-pointer desktop compact band by
  default: sidebar 240 expanded / 56 collapsed, nav rows 32, controls 28-36
  (mode 32), tabs/segments 28, inputs 32, Tools pane 360 (320-480 resizable),
  composer min-height 56, base type 13 / secondary 12, radii 8/12/16, 16px
  icons stroke 1.5. Both themes (light/dark) and both directions (ar/en, RTL
  logical properties).
- **Local workspace confinement.** The shell creates ONE tidy structure inside
  the chosen folder (`momkin-workspace/{README.md,projects,assets,exports,notes,.momkin}`).
  `resolve_inside` refuses absolute paths, traversal, and symlinks/junctions
  that leave the root; reading/writing/running anything outside asks explicit
  permission naming the exact path or command, and every attempt is logged.
- **Honest scope note in the UI.** This first desktop shell focuses on native
  sign-in, the local workspace, Tools and the side preview; assistant
  conversation turns remain in the Momkin web app for now. The composer is the
  one visual composer card with Project/Smart mode controls and no fake model
  replies.

## Build and test

```bash
python3 scripts/check_version.py      # VERSION == Cargo.toml == tauri.conf.json
cargo test --manifest-path src-tauri/Cargo.toml
cargo build --release --manifest-path src-tauri/Cargo.toml
python probes/oc11303_ui_density.py --out ../momkin/agents_reports/shots/1.1.303/p1/dom
python probes/oc11303_desktop_live_proof.py \
  --exe src-tauri/target/release/momkin-desktop.exe \
  --out ../momkin/agents_reports/shots/1.1.303/p1/desktop
```

`MOMKIN_API_BASE` / `MOMKIN_WEB_BASE` are dev-only overrides used by local
harnesses; production defaults are `https://api.momkin.ly/v1` and
`https://momkin.ly`.

Icons are derived from `src-tauri/icons/icon.png` by
`python3 scripts/make_desktop_icons.py` (committed so a build needs no fetch).

## Release flow (this repository only)

1. Bump `VERSION`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` together.
2. Run `cargo test` and `cargo build --release`.
3. Tag `desktop-v<VERSION>` on the release commit; `.github/workflows/desktop.yml`
   builds installers on tag.
4. Signing and auto-update remain unbuilt on purpose; no remote is configured
   for this sibling repository, so the tag is local unless a remote is added.

Nothing is signed (Windows SmartScreen, macOS Gatekeeper, Linux chmod note in
web repo `data/skills/momkin-ship/SKILL.md` section 20).
