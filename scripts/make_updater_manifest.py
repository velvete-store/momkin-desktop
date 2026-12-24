#!/usr/bin/env python3
"""Assemble latest.json (Tauri updater manifest) from the signed artifacts.

Reads VERSION and release_assets/*.sig produced by build_beta.py on each
runner (minisign signatures, our own updater keypair). Refuses to write a
manifest if any platform's signature is missing. URLs point at the GitHub
release asset for tag desktop-v<VERSION>; the manifest itself is published on
the rolling `desktop-updater` release so its URL never changes.
"""
from __future__ import annotations

import json
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = "https://github.com/velvete-store/momkin-desktop/releases/download"


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: make_updater_manifest.py <release_assets_dir>", file=sys.stderr)
        return 2
    assets = Path(sys.argv[1])
    version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    tag = f"desktop-v{version}"
    platforms: dict[str, dict[str, str]] = {}

    def add(platform: str, file_name: str) -> None:
        file_path = assets / file_name
        sig_path = assets / f"{file_name}.sig"
        if not file_path.is_file() or file_path.stat().st_size <= 0:
            raise SystemExit(f"missing updater artifact {file_name}")
        if not sig_path.is_file() or sig_path.stat().st_size <= 0:
            raise SystemExit(f"missing updater signature {file_name}.sig")
        signature = sig_path.read_text(encoding="utf-8").strip()
        if not signature:
            raise SystemExit(f"empty updater signature {file_name}.sig")
        platforms[platform] = {
            "signature": signature,
            "url": f"{REPO}/{tag}/{file_name}",
        }

    add("windows-x86_64", f"Momkin-Desktop-{version}-beta-windows-x64-setup.exe")
    mac_archive = f"Momkin-Desktop-{version}-beta-macos-universal.app.tar.gz"
    add("darwin-x86_64", mac_archive)
    add("darwin-aarch64", mac_archive)
    add("linux-x86_64", f"Momkin-Desktop-{version}-beta-linux-x86_64.AppImage")

    manifest = {
        "version": version,
        "notes": (
            f"Momkin Desktop {version} beta. The installer is unsigned; the update "
            "package is signed with Momkin's own minisign updater key and installed "
            "only when you choose to update."
        ),
        "pub_date": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "platforms": platforms,
    }
    out = assets / "latest.json"
    out.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"MANIFEST {out} version={version} platforms={','.join(sorted(platforms))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
