#!/usr/bin/env bash
# Build the desktop installers from this repository (all platforms, host picks target).
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/check_version.py
(cd src-tauri && cargo test)
npx --yes @tauri-apps/cli@2 build --verbose
echo "Build finished. Installers: src-tauri/target/release/bundle/{msi,nsis,dmg,appimage,deb}"
