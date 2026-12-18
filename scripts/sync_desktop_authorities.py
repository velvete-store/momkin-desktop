#!/usr/bin/env python3
"""OC 1.1.304 - generate the desktop's product-name and icon authorities
from the web product's ONE sources.

Sources (web repo):
  - frontend/src/lib/workspaceNames.ts   (product workspace names, 5 locales)
  - frontend/src/components/icons/index.tsx (Tabler outline sanctioned set)

Output:
  ui/authorities.generated.js
    window.MOMKIN_WORKSPACE_NAMES = { ... }
    window.MOMKIN_ICONS = { stroke: { grid, rendered_size, weight, stroke_width, effective_px }, paths: { Name: ["d", ...] } }

The desktop renders workspace names ONLY from this file and icons ONLY from
this file (thin duotone weight, computed with the web's strokeFor formula for
a 16px rendered size).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

DESKTOP = Path(__file__).resolve().parents[1]
OUT = DESKTOP / "ui" / "authorities.generated.js"

ICON_SIZE = 16
GRID = 24
# web strokeFor(size, weight): target = <=16 ? 1.25 : >=20 ? 1.15 : 1.2;
# base = target * 24 / size; duotone delta = -0.08; JS Math.round(x*100)/100.
import math
STROKE_ATTR = math.floor(((1.25 * GRID / ICON_SIZE) - 0.08) * 100 + 0.5) / 100  # 1.8 (matches JS)
EFFECTIVE_PX = round(STROKE_ATTR * ICON_SIZE / GRID, 4)   # 1.2


def parse_workspace_names(text: str) -> dict[str, dict[str, str]]:
    block = re.search(r"export const WORKSPACE_NAMES[^=]*=\s*\{(.*?)\n\};", text, re.S)
    if not block:
        raise SystemExit("workspaceNames.ts: WORKSPACE_NAMES block not found")
    out: dict[str, dict[str, str]] = {}
    for m in re.finditer(r"(\w+):\s*\{([^}]*)\}", block.group(1)):
        key, body = m.group(1), m.group(2)
        row = {}
        for lm in re.finditer(r"(\w+):\s*'([^']*)'", body):
            row[lm.group(1)] = lm.group(2)
        if row:
            out[key] = row
    # Invert to locale -> key -> name for direct desktop lookup.
    locales: dict[str, dict[str, str]] = {}
    for key, row in out.items():
        for loc, name in row.items():
            locales.setdefault(loc, {})[key] = name
    return {"by_key": out, "locales": locales}


def parse_icons(text: str) -> dict[str, dict]:
    icons: dict[str, dict] = {}
    for m in re.finditer(r"const\s+(\w+)Path\s*=\s*\(\s*([\s\S]*?)\n\s*\);", text):
        name = m.group(1)
        body = m.group(2)
        paths = re.findall(r'<path\s+d="([^"]+)"', body)
        if not paths:
            continue
        comment = ""
        before = text[max(0, m.start() - 260):m.start()]
        cm = re.findall(r"/\*\*\s*([^\n*]+)", before)
        if cm:
            comment = cm[-1].strip()
        icons[name] = {"paths": paths, "source": comment}
    if not icons:
        raise SystemExit("icons/index.tsx: no icon paths parsed")
    return icons


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--web-root", default=str(DESKTOP.parent / "momkin"))
    args = ap.parse_args()
    web = Path(args.web_root)
    ws_src = web / "frontend" / "src" / "lib" / "workspaceNames.ts"
    icons_src = web / "frontend" / "src" / "components" / "icons" / "index.tsx"
    ws_text = ws_src.read_text(encoding="utf-8")
    icons_text = icons_src.read_text(encoding="utf-8")
    names = parse_workspace_names(ws_text)
    icons = parse_icons(icons_text)
    payload = {
        "generated_by": "scripts/sync_desktop_authorities.py",
        "sources": {
            "workspaceNames": {
                "path": "frontend/src/lib/workspaceNames.ts",
                "sha256": hashlib.sha256(ws_src.read_bytes()).hexdigest(),
            },
            "icons": {
                "path": "frontend/src/components/icons/index.tsx",
                "sha256": hashlib.sha256(icons_src.read_bytes()).hexdigest(),
                "family": "Tabler outline (sanctioned set)",
            },
        },
        "workspaceNames": names,
        "icons": {
            "stroke": {
                "grid": GRID,
                "rendered_size": ICON_SIZE,
                "weight": "duotone",
                "stroke_width": STROKE_ATTR,
                "effective_px": EFFECTIVE_PX,
                "formula": "JS Math.round(((1.25*24/16) - 0.08)*100)/100 = 1.8 attr on 24 grid; 1.8*16/24 = 1.2 rendered px",
            },
            "paths": {k: v["paths"] for k, v in sorted(icons.items())},
            "catalog": {k: v["source"] for k, v in sorted(icons.items())},
        },
    }
    js = "// GENERATED - do not edit by hand. Run scripts/sync_desktop_authorities.py\n"
    js += "window.MOMKIN_AUTHORITIES = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n"
    js += "window.MOMKIN_WORKSPACE_NAMES = window.MOMKIN_AUTHORITIES.workspaceNames;\n"
    js += "window.MOMKIN_ICONS = window.MOMKIN_AUTHORITIES.icons;\n"
    OUT.write_text(js, encoding="utf-8", newline="\n")
    sys.stdout.reconfigure(encoding="utf-8")
    print("wrote", OUT.relative_to(DESKTOP), "icons", len(icons), "locales", sorted(names["locales"]))
    print("ws chat ar =", names["locales"].get("ar", {}).get("chat"), "| code ar =", names["locales"].get("ar", {}).get("code"))
    print("ws chat en =", names["locales"].get("en", {}).get("chat"), "| code en =", names["locales"].get("en", {}).get("code"))
    print("stroke_width", STROKE_ATTR, "effective_px", EFFECTIVE_PX)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
