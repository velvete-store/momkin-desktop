#!/usr/bin/env python3
"""Assemble the combined beta manifest from all three runners' artifacts.

Verifies every installer is present, every .sha256 sidecar matches its file,
and every installer carries "beta" in its name. Writes build_manifest.json.
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

SUFFIXES = (".exe", ".msi", ".dmg", ".appimage", ".deb")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: assemble_manifest.py <release_assets_dir>")
        return 2
    root = Path(sys.argv[1])
    version = (Path(__file__).resolve().parents[1] / "VERSION").read_text(encoding="utf-8").strip()
    files = []
    seen_platforms: dict[str, set[str]] = {"windows": set(), "macos": set(), "linux": set()}
    for path in sorted(root.iterdir()):
        if not path.is_file():
            continue
        lower = path.name.lower()
        if not lower.endswith(SUFFIXES) or lower.endswith(".sha256"):
            continue
        if not path.name.startswith("Momkin-Desktop-") or "-beta-" not in path.name:
            print(f"FAIL: unlabelled artifact {path.name}")
            return 1
        digest = sha256_file(path)
        sidecar = root / f"{path.name}.sha256"
        if not sidecar.is_file():
            print(f"FAIL: missing sidecar for {path.name}")
            return 1
        expected = sidecar.read_text(encoding="ascii").strip().split()[0]
        if expected != digest:
            print(f"FAIL: sidecar mismatch for {path.name}")
            return 1
        if "-windows-" in path.name:
            plat = "windows"
        elif "-macos-" in path.name:
            plat = "macos"
        else:
            plat = "linux"
        seen_platforms[plat].add(path.suffix.lower())
        files.append({
            "name": path.name,
            "platform": plat,
            "bytes": path.stat().st_size,
            "sha256": digest,
            "sha256_file": sidecar.name,
        })
    expected_platforms = {"windows": ".exe", "macos": ".dmg", "linux": ".deb"}
    for plat, suffix in expected_platforms.items():
        if suffix not in seen_platforms[plat]:
            print(f"FAIL: no {plat} installer ({suffix}) in {root}")
            return 1
    if ".appimage" not in seen_platforms["linux"]:
        print("FAIL: no Linux AppImage in release assets")
        return 1
    if ".msi" not in seen_platforms["windows"]:
        print("FAIL: no Windows MSI in release assets")
        return 1
    manifest = {
        "product": "Momkin Desktop",
        "version": version,
        "channel": "beta",
        "signed": False,
        "auto_update": True,
        "updater_key": "minisign (Momkin updater keypair)",
        "files": files,
    }
    out = root / "build_manifest.json"
    out.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"MANIFEST {out} {len(files)} installers verified")
    for row in files:
        print(f"  {row['platform']:8s} {row['bytes']:>10d} {row['sha256']} {row['name']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
