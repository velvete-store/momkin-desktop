#!/usr/bin/env python3
"""Build the labelled beta installers from this one source tree.

One recipe shared by the tag workflow's three runners:
  windows -> MSI + NSIS setup (.exe)
  macos   -> universal .dmg (arm64 + x64)
  linux   -> AppImage + .deb

Every artifact is named with "beta", gets a .sha256 sidecar and a per-runner
manifest. Nothing is code-signed (--no-sign) and there is no auto-updater.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
TARGET = ROOT / "src-tauri" / "target"


def run(cmd: list[str]) -> None:
    print("+", " ".join(cmd), flush=True)
    subprocess.run(cmd, cwd=ROOT, check=True)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def git_head() -> str:
    try:
        return subprocess.run(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True
        ).stdout.strip()
    except Exception:  # noqa: BLE001
        return "unknown"


def host_platform() -> str:
    if sys.platform.startswith("win"):
        return "windows"
    if sys.platform == "darwin":
        return "macos"
    if sys.platform.startswith("linux"):
        return "linux"
    raise SystemExit(f"unsupported host platform: {sys.platform}")


def newest(pattern: str) -> Path:
    matches = sorted(ROOT.glob(pattern), key=lambda p: p.stat().st_mtime, reverse=True)
    if not matches:
        raise SystemExit(f"no bundle matched {pattern}")
    return matches[0]


def copy_out(src: Path, out_name: str, dist: Path) -> dict:
    out = dist / out_name
    shutil.copy2(src, out)
    if out.stat().st_size <= 0:
        raise SystemExit(f"empty artifact: {out}")
    digest = sha256_file(out)
    (dist / f"{out_name}.sha256").write_text(f"{digest}  {out_name}\n", encoding="ascii", newline="\n")
    print(f"BUILT {out_name} {out.stat().st_size} B sha256={digest}")
    return {"name": out_name, "bytes": out.stat().st_size, "sha256": digest}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-tests", action="store_true")
    ap.add_argument("--skip-build", action="store_true")
    args = ap.parse_args()

    run([sys.executable, "scripts/check_version.py"])
    if not args.skip_tests:
        run(["cargo", "test", "--manifest-path", "src-tauri/Cargo.toml"])

    plat = host_platform()
    files: list[dict] = []

    if not args.skip_build:
        npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
        cmd = [npx, "--yes", "@tauri-apps/cli@2", "build", "--verbose", "--no-sign"]
        if plat == "windows":
            cmd += ["--bundles", "msi,nsis"]
        elif plat == "macos":
            cmd += ["--target", "universal-apple-darwin", "--bundles", "dmg"]
        else:
            cmd += ["--bundles", "appimage,deb"]
        run(cmd)

    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    if plat == "windows":
        msi = newest("src-tauri/target/**/bundle/msi/*.msi")
        exe = newest("src-tauri/target/**/bundle/nsis/*.exe")
        files.append(copy_out(exe, f"Momkin-Desktop-{VERSION}-beta-windows-x64-setup.exe", dist))
        files.append(copy_out(msi, f"Momkin-Desktop-{VERSION}-beta-windows-x64.msi", dist))
    elif plat == "macos":
        dmg = newest("src-tauri/target/**/bundle/dmg/*.dmg")
        files.append(copy_out(dmg, f"Momkin-Desktop-{VERSION}-beta-macos-universal.dmg", dist))
    else:
        appimage = newest("src-tauri/target/**/bundle/appimage/*.AppImage")
        deb = newest("src-tauri/target/**/bundle/deb/*.deb")
        files.append(copy_out(appimage, f"Momkin-Desktop-{VERSION}-beta-linux-x86_64.AppImage", dist))
        files.append(copy_out(deb, f"Momkin-Desktop-{VERSION}-beta-linux-amd64.deb", dist))

    manifest = {
        "product": "Momkin Desktop",
        "version": VERSION,
        "channel": "beta",
        "platform": plat,
        "arch": platform.machine(),
        "signed": False,
        "auto_update": False,
        "built_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "git_sha": git_head(),
        "files": files,
    }
    (dist / f"build_manifest_{plat}.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
