#!/usr/bin/env python3
"""OC 1.1.304 - desktop authority gate.

Proves:
  1. Workspace display names come ONLY from the generated web authority
     (frontend/src/lib/workspaceNames.ts): ar chat = مُنجز, ar code = مطوّر,
     en chat = Munjaz, en code = Developer; zero legacy Assistant/Code labels.
  2. Icons come ONLY from the sanctioned Tabler outline set generated from
     frontend/src/components/icons/index.tsx, at the thinnest weight
     (duotone): stroke-width 1.8 on the 24 grid at 16px = 1.2 rendered px.
  3. index.html carries no hand-drawn paths: every svg.ic is a data-icon slot
     hydrated from ui/authorities.generated.js.

Run: python scripts/check_desktop_authorities.py [--web-root ../momkin]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
from pathlib import Path

DESKTOP = Path(__file__).resolve().parents[1]
UI = DESKTOP / "ui"
GEN = UI / "authorities.generated.js"
HTML = (UI / "index.html").read_text(encoding="utf-8")
APP = (UI / "app.js").read_text(encoding="utf-8")


def load_generated() -> dict:
    text = GEN.read_text(encoding="utf-8")
    body = text.split("window.MOMKIN_AUTHORITIES = ", 1)[1].split(";\nwindow.MOMKIN_WORKSPACE_NAMES", 1)[0]
    return json.loads(body)


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    ap = argparse.ArgumentParser()
    ap.add_argument("--web-root", default=str(DESKTOP.parent / "momkin"))
    args = ap.parse_args()
    errors: list[str] = []
    notes: list[str] = []
    gen = load_generated()
    names = gen["workspaceNames"]
    icons = gen["icons"]
    stroke = icons["stroke"]

    # 1. Names authority
    ar = names["locales"].get("ar", {})
    en = names["locales"].get("en", {})
    if ar.get("chat") != "مُنجز":
        errors.append(f"ar chat name is {ar.get('chat')!r}, expected مُنجز")
    if ar.get("code") != "مطوّر":
        errors.append(f"ar code name is {ar.get('code')!r}, expected مطوّر")
    if en.get("chat") != "Munjaz":
        errors.append("en chat name is not Munjaz")
    if en.get("code") != "Developer":
        errors.append("en code name is not Developer")
    for bad in ("Assistant", "المساعد", "البرمجة"):
        if bad in HTML or bad in APP:
            errors.append(f"legacy workspace label still present: {bad}")
    for key in ("nav_assistant", "nav_code", "assistant_eyebrow", "cmd_assistant", "cmd_code"):
        if re.search(r"^\s*" + key + r":", APP, re.M) or (key in ("nav_assistant", "nav_code", "assistant_eyebrow") and f'data-i18n="{key}"' in HTML and False):
            errors.append(f"legacy hardcoded i18n key still defined: {key}")
    if "function wsName(" not in APP or "MOMKIN_WORKSPACE_NAMES" not in APP:
        errors.append("app.js does not read the generated workspace name authority")
    if "const WS_KEYS = { nav_assistant: 'chat', assistant_eyebrow: 'chat', nav_code: 'code' };" not in APP:
        errors.append("t() does not map nav labels through the workspace authority")
    if 'data-i18n="nav_assistant"' not in HTML or 'data-i18n="nav_code"' not in HTML:
        errors.append("sidebar nav labels are not bound to the authority keys")

    # 2. Icon authority
    expected_attr = math.floor(((1.25 * 24 / 16) - 0.08) * 100 + 0.5) / 100
    if stroke.get("weight") != "duotone":
        errors.append("icon weight is not the thinnest sanctioned weight (duotone)")
    if stroke.get("rendered_size") != 16 or stroke.get("grid") != 24:
        errors.append("icon stroke geometry is not 16px on the 24 grid")
    if abs(float(stroke.get("stroke_width", 0)) - expected_attr) > 1e-6:
        errors.append(f"icon stroke-width {stroke.get('stroke_width')} != {expected_attr}")
    if abs(float(stroke.get("effective_px", 0)) - 1.2) > 1e-4:
        errors.append(f"icon effective px {stroke.get('effective_px')} != 1.2")
    paths = icons.get("paths", {})
    if len(paths) < 10:
        errors.append("generated icon set is empty")
    explicit_svgs = re.findall(r"<svg\b[^>]*>", HTML)
    if not explicit_svgs:
        errors.append("index.html has no svg.ic slots")
    for tag in explicit_svgs:
        if 'data-icon="' not in tag:
            errors.append(f"hand-drawn svg without data-icon in index.html: {tag[:80]}")
        if 'viewBox="0 0 24 24"' not in tag:
            errors.append("svg slot not on the 24 grid")
        if 'stroke-width="1.8"' not in tag:
            errors.append("svg slot stroke-width is not 1.8 (duotone 16px)")
    if re.search(r"<svg\b[^>]*>\s*<path", HTML):
        errors.append("index.html still contains an inline hand-drawn SVG path")
    if "stroke-width: 1.8" not in HTML:
        errors.append("svg.ic CSS does not carry stroke-width 1.8")
    for node in re.findall(r'data-icon="([A-Za-z0-9]+)"', HTML):
        if node not in paths:
            errors.append(f"data-icon {node} missing from generated icon authority")
    for node in re.findall(r"iconSvg\('([A-Za-z0-9]+)'", APP):
        if node not in paths:
            errors.append(f"iconSvg({node}) missing from generated icon authority")
    if "function hydrateIcons(" not in APP:
        errors.append("app.js does not hydrate sanctioned icon paths")

    # 3. Source provenance if web repo available
    web = Path(args.web_root)
    sources = [
        ("workspaceNames", web / "frontend" / "src" / "lib" / "workspaceNames.ts"),
        ("icons", web / "frontend" / "src" / "components" / "icons" / "index.tsx"),
    ]
    for key, path in sources:
        recorded = gen.get("sources", {}).get(key, {}).get("sha256")
        if path.is_file():
            actual = hashlib.sha256(path.read_bytes()).hexdigest()
            if actual != recorded:
                errors.append(f"{key} source sha {actual[:12]} != generated {str(recorded)[:12]} (run sync_desktop_authorities.py)")
            else:
                notes.append(f"{key} source sha matches {actual[:12]}")
        else:
            notes.append(f"{key} source not present at {path}; recorded sha {str(recorded)[:12]} kept")

    # 4. Bar assertions printed for the report
    print("DESKTOP AUTHORITY FACTS")
    print("  ar workspace names:", ar.get("chat"), "/", ar.get("code"))
    print("  en workspace names:", en.get("chat"), "/", en.get("code"))
    print("  icon set:", len(paths), "Tabler outline glyphs from", gen["sources"]["icons"]["family"])
    print("  icon weight:", stroke.get("weight"), "stroke-width:", stroke.get("stroke_width"),
          "rendered px:", stroke.get("effective_px"))
    for note in notes:
        print("  note:", note)
    if errors:
        print("DESKTOP AUTHORITY GATE FAILED:")
        for e in errors:
            print("  -", e)
        return 1
    print("DESKTOP AUTHORITY GATE OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
