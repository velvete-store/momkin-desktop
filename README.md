# Momkin desktop shell (Tauri 2)

**Own repository since OC_11288 P3.** The desktop app lives outside the web
product tree (`momkin` repo), with its own build and desktop release flow.
Versioning starts from the 1.1.287 baseline that was moved here; future
desktop releases use `desktop-v<VERSION>` tags independently of web releases.
Desktop feature work is DEFERRED until the web product is finished; the design
direction for the next desktop round is recorded in the web repo at
`references/desktop/DESKTOP_DIRECTION.md`.

The real Momkin web app in a native window, plus the one thing a browser cannot
give the reader: **a local workspace folder** the app may read and write,
confined by construction.

## What it is

- **The app you already have.** The window loads `https://momkin.ly/app`; the
  session, the credits, the workspaces and the account are the product's own.
- **A local workspace folder.** The reader picks a folder; the shell creates
  ONE tidy structure inside it (`momkin-workspace/{README.md,projects,assets,exports,notes,.momkin}`)
  and never touches anything outside it.
- **Window chrome, menus, tray, single instance, deep links, honest offline card.**
- **The folder protocol** (`src-tauri/src/main.rs::resolve_inside`): absolute
  paths refused, `..`/root/prefix refused, canonicalised path must stay under
  the canonical workspace root (junctions/symlinks cannot escape).

## Bridge and permissions (web side lives in the `momkin` repo)

- The web app's typed door is `frontend/src/lib/desktopBridge.ts`; the working
  mode control lives INSIDE the web composer card (two icon buttons above the
  mic row) and only renders when the Tauri bridge exists (OC_11288 P1).
- Project/Smart permissions, pending prompt, grants (revocable), visible log
  and the 15-tool catalogue are enforced here in Rust
  (`src-tauri/src/permissions.rs`, `src-tauri/src/main.rs`) and surfaced by the
  web composer surface when the bridge is present.
- `tool-catalogue.json` carries the pre-loaded catalogue (code, video, images,
  documents, business + 6 built-in skills). Installs are never remembered.

## Build and run

```bash
python3 scripts/check_version.py          # VERSION == Cargo.toml == tauri.conf.json
cd src-tauri && cargo test                # folder protocol + permission layer proof
cd .. && npx --yes @tauri-apps/cli@2 build   # installers in src-tauri/target/release/bundle/
# or: bash scripts/build.sh
```

Icons are derived from `src-tauri/icons/icon.png` by
`python3 scripts/make_desktop_icons.py` (committed so a build needs no fetch).

## Release flow (this repository only)

1. Bump `VERSION`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` together.
2. Run `bash scripts/release.sh` (checks mirrors, `cargo test`, builds, writes
   `dist/momkin-desktop-<VERSION>-sha256.txt`, tags `desktop-v<VERSION>`).
3. Push the tag; `.github/workflows/desktop.yml` builds MSI/NSIS on Windows,
   .dmg on macOS, AppImage/.deb on Ubuntu, uploads them and publishes the
   GitHub release for the tag.

Nothing is signed (Windows SmartScreen, macOS Gatekeeper, Linux chmod note in
web repo `data/skills/momkin-ship/SKILL.md` section 20). Auto-update remains
unbuilt on purpose.

## What remains (stated, not faked)

- Signing, auto-update, native launch proof on this machine (no MSVC/SDK;
  Linux/macOS launch proof), in-session offline interception.
- The next desktop round's clean shell + persistent side preview spec is in
  the web repo `references/desktop/DESKTOP_DIRECTION.md`.
