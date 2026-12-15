#!/usr/bin/env python3
"""Check the desktop version mirrors agree (VERSION, Cargo.toml, tauri.conf)."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    cargo = (ROOT / "src-tauri" / "Cargo.toml").read_text(encoding="utf-8")
    cargo_ver = re.search(r'^version\s*=\s*"([^"]+)"', cargo, re.M)
    conf = json.loads((ROOT / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))
    conf_ver = str(conf.get("version", ""))
    print(f"VERSION={version} Cargo.toml={cargo_ver.group(1) if cargo_ver else '?'} tauri.conf={conf_ver}")
    if not version or version != (cargo_ver.group(1) if cargo_ver else "") or version != conf_ver:
        print("version mirrors disagree")
        return 1
    print("OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
