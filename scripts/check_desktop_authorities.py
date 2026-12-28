#!/usr/bin/env python3
"""OC_11308 P0.1 - desktop architecture gate (No-Parallel-UI).

The desktop shell is the native frame and bridge around the REAL Momkin web
app. This gate fails if the parallel local product UI or any excuse string
comes back:

  1. ui/ carries NO parallel product UI (no app.js, workspace.html,
     authorities.generated.js). ui/index.html is a redirect-only fallback and
     carries no composer/turn/workspace copy.
  2. main.rs creates the main window with the real web app origin
     (WebviewUrl::External + https://momkin.ly/app) and no File/View/Help menu.
  3. capabilities/default.json grants the native commands ONLY to the Momkin
     web origin (no wildcard, no localhost) and lists the auth, memory, folder,
     preview, permission and tool commands.
  4. build.rs generates allow-* permissions for those app commands.
  5. README and source contain no "model turns run in the web app" / "local
     workspace actions only" excuse strings; source has the native memory
     graph module and the web bridge has the real-app auth + memory doors.

Run: python scripts/check_desktop_authorities.py [--web-root ../momkin-11308-build]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

DESKTOP = Path(__file__).resolve().parents[1]
EXCUSES = [
    "model turns, model tier and effort run in the momkin web app",
    "model turns (including model tier and effort) stay in the momkin web app",
    "does not run model turns",
    "local workspace actions only",
    "assistant turns remain in the momkin web app",
    "conversation turns remain in the momkin web app for now",
    "cloud engines live in the web app",
    "the web app runs swarm",
    "stay in the momkin web app for now",
    "model turns run in the web app",
]
REQUIRED_PERMISSIONS = [
    "allow-desktop-session-refresh",
    "allow-desktop-sign-out",
    "allow-auth-device-start",
    "allow-auth-device-poll",
    "allow-memory-sync-account",
    "allow-memory-create-entities",
    "allow-memory-search-nodes",
    "allow-workspace-preview",
    "allow-workspace-choose",
    "allow-permission-respond",
    "allow-run-command",
    "allow-voice-disguise",
]


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    ap = argparse.ArgumentParser()
    ap.add_argument("--web-root", default=str(DESKTOP.parent / "momkin-11308-build"))
    args = ap.parse_args()
    errors: list[str] = []
    notes: list[str] = []

    # 1. no parallel product UI
    ui = DESKTOP / "ui"
    for gone in ("app.js", "workspace.html", "authorities.generated.js"):
        if (ui / gone).exists():
            errors.append(f"parallel local UI file is back: ui/{gone}")
    html = (ui / "index.html").read_text(encoding="utf-8") if (ui / "index.html").is_file() else ""
    if not html:
        errors.append("ui/index.html fallback missing")
    for marker in ("composer", "type=\"text\"", "data-i18n", "assistant", "turn-answer", "auth-screen"):
        if marker in html:
            errors.append(f"parallel UI marker in ui/index.html: {marker}")
    if "momkin.ly/app" not in html or "location.replace" not in html:
        errors.append("ui/index.html fallback does not redirect to the real app")
    notes.append("ui/: 1 redirect-only fallback, 0 parallel product UI files")

    # 2. real app window
    main_rs = (DESKTOP / "src-tauri" / "src" / "main.rs").read_text(encoding="utf-8")
    if 'WebviewUrl::External(app_url())' not in main_rs and 'WebviewUrl::External(launch_url())' not in main_rs:
        errors.append("main window does not load the real web app via WebviewUrl::External(app_url()/launch_url())")
    if 'WebviewUrl::External(launch_url())' in main_rs and ('fn launch_url()' not in main_rs or 'app_url()' not in main_rs):
        errors.append("launch_url must fall back to app_url() for normal launches")
    if 'format!("{}/app", web_base())' not in main_rs or "https://momkin.ly" not in main_rs:
        errors.append("app_url does not default to https://momkin.ly/app")
    if "fn build_menu" in main_rs or "SubmenuBuilder" in main_rs:
        errors.append("1990s application menu bar returned")
    if "mod memory;" not in main_rs or "memory_sync_account" not in main_rs:
        errors.append("native memory commands missing from main.rs")
    notes.append("main.rs: external real-app window, no app menu, native memory module")

    # 3. scoped capability
    cap = json.loads((DESKTOP / "src-tauri" / "capabilities" / "default.json").read_text(encoding="utf-8"))
    urls = (cap.get("remote") or {}).get("urls") or []
    if not urls or any("*" in u.replace("www.momkin.ly", "") and u.startswith("https://*") for u in urls):
        errors.append(f"remote capability has a wildcard origin: {urls}")
    allowed_hosts = {"momkin.ly", "www.momkin.ly"}
    for u in urls:
        host = u.split("://", 1)[-1].split("/", 1)[0]
        if host not in allowed_hosts:
            errors.append(f"remote capability grants a non-Momkin origin: {u}")
    for perm in REQUIRED_PERMISSIONS:
        if perm not in cap.get("permissions", []):
            errors.append(f"capability missing {perm}")
    if cap.get("windows") != ["main"]:
        errors.append(f"capability windows should be ['main'], got {cap.get('windows')}")
    notes.append(f"capability: {len(urls)} remote URL pattern(s), {len(cap.get('permissions', []))} permissions, momkin.ly only")

    # 4. build.rs manifest
    build_rs = (DESKTOP / "src-tauri" / "build.rs").read_text(encoding="utf-8")
    if "AppManifest::new().commands(COMMANDS)" not in build_rs:
        errors.append("build.rs does not generate app command permissions")
    for cmd in ("desktop_session_refresh", "memory_sync_account", "memory_search_nodes", "workspace_preview"):
        if f'"{cmd}"' not in build_rs:
            errors.append(f"build.rs command manifest missing {cmd}")
    notes.append("build.rs: app command manifest present")

    # 5. no excuse strings anywhere in shipped source/readme
    for rel in ("README.md", "src-tauri/src/main.rs", "src-tauri/src/memory.rs", "src-tauri/src/permissions.rs", "ui/index.html"):
        path = DESKTOP / rel
        text = path.read_text(encoding="utf-8").lower()
        for excuse in EXCUSES:
            if excuse in text:
                errors.append(f"excuse string in {rel}: {excuse!r}")

    # 6. web bridge doors (when the web worktree is present)
    web = Path(args.web_root)
    bridge = web / "frontend" / "src" / "lib" / "desktopBridge.ts"
    if bridge.is_file():
        btxt = bridge.read_text(encoding="utf-8")
        for marker in ("bootstrapDesktopAccessToken", "desktop_session_refresh", "desktopMemory", "memory_sync_account", "memory_protocol"):
            if marker not in btxt:
                errors.append(f"web desktopBridge missing {marker}")
        auth_card = web / "frontend" / "src" / "components" / "DesktopAuthCard.tsx"
        if not auth_card.is_file():
            errors.append("web DesktopAuthCard missing")
        pane = web / "frontend" / "src" / "components" / "DesktopLocalPane.tsx"
        if not pane.is_file():
            errors.append("web DesktopLocalPane missing")
        notes.append("web bridge: bootstrap + auth + native memory + local pane present")
    else:
        notes.append(f"web worktree not at {web}; bridge markers skipped")

    print("DESKTOP ARCHITECTURE FACTS")
    for note in notes:
        print("  note:", note)
    if errors:
        print("DESKTOP ARCHITECTURE GATE FAILED:")
        for err in errors:
            print("  -", err)
        return 1
    print("DESKTOP ARCHITECTURE GATE OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
