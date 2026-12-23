#!/usr/bin/env python3
"""Build the labelled Windows beta installer + checksum from this source tree.

One recipe used by the tag-triggered GitHub workflow and by a local run:
    1. version mirrors must agree (VERSION, Cargo.toml, tauri.conf.json);
    2. Rust tests must pass;
    3. Tauri builds the NSIS setup executable;
    4. the artifact is copied to dist/ under its honest beta name with a
       matching .sha256 sidecar and build_manifest.json.

It is deliberately unsigned and has no auto-updater. Never label the output
anything other than beta until signing and auto-update exist.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()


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


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-tests", action="store_true")
    ap.add_argument("--skip-build", action="store_true")
    args = ap.parse_args()

    run([sys.executable, "scripts/check_version.py"])
    if not args.skip_tests:
        run(["cargo", "test", "--manifest-path", "src-tauri/Cargo.toml"])
    if not args.skip_build:
        # On Windows npx is npx.cmd; CreateProcess does not resolve the .cmd
        # extension by itself, so resolve it explicitly.
        npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
        run([npx, "--yes", "@tauri-apps/cli@2", "build", "--verbose", "-b", "nsis"])

    bundle = ROOT / "src-tauri" / "target" / "release" / "bundle" / "nsis"
    installers = sorted(bundle.glob("*.exe"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not installers:
        raise SystemExit(f"no NSIS installer found under {bundle}")

    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    name = f"Momkin-Desktop-{VERSION}-beta-windows-x64-setup.exe"
    out = dist / name
    shutil.copy2(installers[0], out)
    digest = sha256_file(out)
    (dist / f"{name}.sha256").write_text(f"{digest}  {name}\n", encoding="ascii", newline="\n")
    manifest = {
        "product": "Momkin Desktop",
        "version": VERSION,
        "channel": "beta",
        "platform": "windows-x64",
        "signed": False,
        "auto_update": False,
        "built_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "git_sha": git_head(),
        "files": [{"name": name, "bytes": out.stat().st_size, "sha256": digest}],
    }
    (dist / "build_manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    print(f"BUILT {name} {out.stat().st_size} B sha256={digest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
