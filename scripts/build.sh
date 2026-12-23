#!/usr/bin/env bash
# Build the labelled beta installers for this host from one source tree.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/build_beta.py
echo "Build finished. Installers and sidecars are in dist/"
