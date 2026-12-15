#!/usr/bin/env bash
# Desktop release flow: verify version mirrors, build, checksum, tag desktop-v<VERSION>.
# Pushing and publishing are done by .github/workflows/desktop.yml on the tag.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/check_version.py
bash scripts/build.sh
VERSION="$(cat VERSION)"
TAG="desktop-v${VERSION}"
mkdir -p dist
find src-tauri/target/release/bundle -type f \
  \( -name '*.msi' -o -name '*.exe' -o -name '*.dmg' -o -name '*.AppImage' -o -name '*.deb' \) \
  -exec cp {} dist/ \;
( cd dist && sha256sum * > "momkin-desktop-${VERSION}-sha256.txt" )
if ! git rev-parse -q --verify "refs/tags/${TAG}" >/dev/null; then
  git tag -a "${TAG}" -m "Momkin desktop ${VERSION}"
fi
echo "Release ${TAG} ready. Push the tag to build and publish the installers."
