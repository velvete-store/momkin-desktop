#!/usr/bin/env bash
# Desktop release flow: version check, beta build, checksum, tag desktop-v<VERSION>.
# Pushing and publishing are done by .github/workflows/desktop.yml on the tag.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/build_beta.py
VERSION="$(cat VERSION)"
TAG="desktop-v${VERSION}"
if ! git rev-parse -q --verify "refs/tags/${TAG}" >/dev/null; then
  git tag -a "${TAG}" -m "Momkin desktop ${VERSION}"
fi
echo "Release ${TAG} ready. Push the tag to build and publish the installers."
