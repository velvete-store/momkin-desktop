#!/usr/bin/env python3
"""OC 1.1.303 P1.7 - LIVE proof of the native Momkin desktop shell.

Launches the real Tauri window, signs in through the LIVE browser device-code
flow on momkin.ly/device, verifies the OS keychain credential, chooses a folder
in context after sign-in, writes/reads inside it, opens the side preview, and
proves an outside path is refused without approval. OS window captures are
taken with a DPI-aware screen grab; every fact is written to facts.json.

Credentials come from env ONLY (MOMKIN_PRODUCT_EMAIL / MOMKIN_PRODUCT_PASS);
nothing secret is written to disk or printed.
"""
from __future__ import annotations

import argparse
import ctypes
import ctypes.wintypes as wt
import json
import os
import pathlib
import shutil
import subprocess
import sys
import time
from datetime import UTC, datetime

from PIL import ImageGrab, ImageStat
from playwright.sync_api import sync_playwright

try:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
except Exception:
    try:
        ctypes.windll.user32.SetProcessDPIAware()
    except Exception:
        pass

user32 = ctypes.windll.user32


def utcnow() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def find_hwnd(pid: int) -> int | None:
    found: list[int] = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(hwnd, _lparam):
        x = wt.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(x))
        if x.value == pid and user32.IsWindowVisible(hwnd):
            buf = ctypes.create_unicode_buffer(256)
            user32.GetWindowTextW(hwnd, buf, 256)
            if buf.value == "Momkin":
                found.append(hwnd)
        return True

    user32.EnumWindows(cb, 0)
    return found[0] if found else None


def center_in_workarea(hwnd: int) -> None:
    rect = wt.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(rect))
    work = wt.RECT()
    user32.SystemParametersInfoW(0x0030, 0, ctypes.byref(work), 0)
    w = rect.right - rect.left
    h = rect.bottom - rect.top
    x = work.left + max(0, (work.right - work.left - w) // 2)
    y = work.top + max(0, (work.bottom - work.top - h) // 2)
    user32.SetWindowPos(hwnd, 0, x, y, 0, 0, 0x0001 | 0x0004 | 0x0010)


def capture(hwnd: int, path: pathlib.Path) -> dict:
    user32.ShowWindow(hwnd, 9)
    user32.SetForegroundWindow(hwnd)
    time.sleep(0.7)
    rect = wt.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(rect))
    bbox = (rect.left, rect.top, rect.right, rect.bottom)
    img = ImageGrab.grab(bbox=bbox)
    # WebView2's first paint can lag the DOM by a frame or two; retry on a
    # blank uniform frame (the window is centered above the taskbar so an
    # unpainted capture has stddev ~0).
    for _ in range(4):
        if ImageStat.Stat(img.convert("L")).stddev[0] > 1.0:
            break
        time.sleep(0.8)
        user32.SetForegroundWindow(hwnd)
        img = ImageGrab.grab(bbox=bbox)
    img.save(path)
    return {
        "file": path.name,
        "width": img.width,
        "height": img.height,
        "rect": [rect.left, rect.top, rect.right, rect.bottom],
    }


def keychain_present() -> bool:
    try:
        out = subprocess.run(["cmdkey", "/list"], capture_output=True, text=True, timeout=20).stdout
    except Exception:
        return False
    return "session.ly.momkin.desktop" in out


def clear_keychain() -> None:
    subprocess.run(["cmdkey", "/delete:session.ly.momkin.desktop"], capture_output=True, text=True, timeout=20)


def set_prefs(page, locale: str, theme: str) -> None:
    for _ in range(3):
        cur_loc = page.evaluate("localStorage.getItem('momkin_desktop_locale') || 'ar'")
        if cur_loc != locale:
            page.click('[data-testid="lang-toggle"]')
            page.wait_for_timeout(160)
        else:
            break
    for _ in range(3):
        cur_theme = page.evaluate("localStorage.getItem('momkin_desktop_theme') || 'light'")
        if cur_theme != theme:
            page.click('[data-testid="theme-toggle"]')
            page.wait_for_timeout(160)
        else:
            break
    page.wait_for_timeout(180)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--exe", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--cdp-port", type=int, default=9333)
    ap.add_argument("--keep-signed-in", action="store_true")
    args = ap.parse_args()
    email = os.environ.get("MOMKIN_PRODUCT_EMAIL", "")
    password = os.environ.get("MOMKIN_PRODUCT_PASS", "")
    if not email or not password:
        print("missing MOMKIN_PRODUCT_EMAIL / MOMKIN_PRODUCT_PASS")
        return 2
    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    facts: dict = {
        "checked_at_utc": utcnow(),
        "api": "https://api.momkin.ly/v1",
        "web": "https://momkin.ly",
        "window": {},
        "auth": {},
        "browser": {},
        "workspace": {},
        "preview": {},
        "outside": {},
        "keychain": {},
        "density": {},
        "captures": [],
        "checks": {},
        "errors": [],
    }
    cfg = pathlib.Path(os.environ["APPDATA"]) / "ly.momkin.desktop" / "workspace.json"
    if cfg.exists():
        cfg.unlink()
    clear_keychain()
    facts["keychain"]["present_after_reset"] = keychain_present()

    tmp = pathlib.Path(os.environ["TEMP"]) / "oc11303_live"
    shutil.rmtree(tmp, ignore_errors=True)
    folder = tmp / "project-folder"
    folder.mkdir(parents=True)
    outside = tmp / "outside-secret.txt"
    outside.write_text("OUTSIDE-SECRET-LIVE-PROOF", encoding="utf-8")

    env = os.environ.copy()
    env["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = f"--remote-debugging-port={args.cdp_port}"
    proc = subprocess.Popen([args.exe], env=env)
    try:
        hwnd = None
        for _ in range(40):
            time.sleep(0.5)
            hwnd = find_hwnd(proc.pid)
            if hwnd:
                break
        if not hwnd:
            raise RuntimeError("native window not found")
        center_in_workarea(hwnd)
        facts["window"]["hwnd"] = int(hwnd)
        facts["window"]["title"] = "Momkin"
        facts["window"]["menu_handle"] = int(user32.GetMenu(hwnd) or 0)
        facts["window"]["no_menu_bar"] = int(user32.GetMenu(hwnd) or 0) == 0
        style = user32.GetWindowLongW(hwnd, -16) & 0xFFFFFFFF
        facts["window"]["has_native_caption"] = bool(style & 0x00C00000)
        facts["window"]["decorations_style"] = hex(style)

        with sync_playwright() as pw:
            browser = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{args.cdp_port}")
            page = browser.contexts[0].pages[0]
            page.wait_for_selector('[data-testid="auth-screen"]:not(.hidden)', timeout=15000)
            page.wait_for_function(
                "/(?:[A-Z0-9]{4})-(?:[A-Z0-9]{4})/.test(document.querySelector('[data-testid=user-code]').textContent)",
                timeout=20000,
            )
            code = page.text_content('[data-testid="user-code"]').strip()
            facts["auth"]["user_code"] = code
            facts["auth"]["auth_screen_visible"] = page.is_visible('[data-testid="auth-screen"]')
            facts["auth"]["workspace_hidden_on_first_run"] = not page.is_visible('[data-testid="workspace"]')
            facts["auth"]["no_folder_prompt_before_sign_in"] = not page.is_visible('[data-testid="folder-context-input"]')
            facts["auth"]["no_password_input_in_desktop"] = page.locator('input[type="password"]').count() == 0
            page.wait_for_timeout(900)
            facts["captures"].append(capture(hwnd, out / "01_auth_code.png"))

            # Browser approval on the LIVE momkin.ly/device page.
            bctx = playwright_browser_context(pw, locale="en", theme="light")
            bpage = bctx.new_page()
            bpage.goto("https://momkin.ly/device?code=" + code, wait_until="domcontentloaded", timeout=60000)
            bpage.wait_for_selector('[data-testid="device-page"]', timeout=45000)
            bpage.wait_for_timeout(700)
            bpage.screenshot(path=str(out / "device_01_live_signin.png"))
            facts["browser"]["device_page_loaded"] = True
            sign_in = bpage.locator('[data-testid="device-sign-in-link"]')
            facts["browser"]["needs_sign_in"] = sign_in.count() > 0
            if sign_in.count() > 0:
                sign_in.click()
                bpage.wait_for_url("**/auth**", timeout=45000)
                bpage.wait_for_selector("#email", timeout=30000)
                bpage.fill("#email", email)
                bpage.fill("#password", password)
                bpage.click('[data-testid="auth-submit"]')
                bpage.wait_for_url("**/device**", timeout=45000)
            bpage.wait_for_selector('[data-testid="device-approve"]', timeout=45000)
            bpage.wait_for_timeout(600)
            page_code = (bpage.get_attribute('[data-testid="device-code"]', "data-code") or "").strip()
            facts["browser"]["same_code_on_browser"] = page_code == code
            facts["browser"]["code"] = page_code
            facts["browser"]["signed_in_as"] = bpage.text_content('[data-testid="device-signed-in-as"]')
            bpage.screenshot(path=str(out / "device_02_live_approval.png"))
            bpage.click('[data-testid="device-approve"]')
            bpage.wait_for_selector('[data-testid="device-approved"]', timeout=30000)
            bpage.screenshot(path=str(out / "device_03_live_approved.png"))
            facts["browser"]["approved_shown"] = bpage.locator('[data-testid="device-approved"]').count() > 0
            bctx.close()

            # Desktop poll completes and lands in the workspace.
            page.wait_for_selector('[data-testid="workspace"]:not(.hidden)', timeout=30000)
            page.wait_for_timeout(900)
            facts["auth"]["signed_in_desktop"] = page.is_visible('[data-testid="workspace"]')
            facts["auth"]["account_email"] = page.text_content('[data-testid="account-email"]')
            facts["auth"]["account_matches"] = facts["auth"]["account_email"].strip().lower() == email.lower()
            storage_keys = page.evaluate("Object.keys(localStorage)")
            session_keys = page.evaluate("Object.keys(sessionStorage)")
            facts["keychain"]["desktop_localStorage_keys"] = storage_keys
            facts["keychain"]["desktop_sessionStorage_keys"] = session_keys
            facts["keychain"]["tokens_not_in_localStorage"] = all(
                "token" not in k.lower() and "momkin_access" not in k.lower() for k in storage_keys + session_keys
            )
            facts["keychain"]["present_after_sign_in"] = keychain_present()
            facts["keychain"]["target"] = "session.ly.momkin.desktop"
            facts["workspace"]["lands_on_assistant"] = page.is_visible('[data-testid="view-assistant"]')
            facts["workspace"]["code_view_hidden_first"] = not page.is_visible('[data-testid="view-code"]')
            facts["workspace"]["no_blocking_folder_gate"] = not page.is_visible('[data-testid="folder-context-input"]')
            page.evaluate("new Promise(r => setTimeout(r, 200))")

            # All four theme/direction combos for the assistant empty state.
            combos = [("ar", "light", "02_assistant_ar_light.png"),
                      ("en", "light", "03_assistant_en_light.png"),
                      ("ar", "dark", "04_assistant_ar_dark.png"),
                      ("en", "dark", "05_assistant_en_dark.png")]
            for loc, theme, fname in combos:
                set_prefs(page, loc, theme)
                facts["captures"].append(capture(hwnd, out / fname))

            # Code view asks for the folder IN CONTEXT (after sign-in).
            set_prefs(page, "en", "dark")
            page.click('[data-testid="nav-code"]')
            page.wait_for_selector('[data-testid="folder-context-input"]', timeout=8000)
            facts["workspace"]["folder_question_in_context"] = page.is_visible('[data-testid="folder-context-input"]')
            facts["workspace"]["folder_context_title"] = page.text_content('#code-context h2')
            facts["captures"].append(capture(hwnd, out / "06_code_folder_question_en_dark.png"))
            set_prefs(page, "ar", "light")
            facts["captures"].append(capture(hwnd, out / "07_code_folder_question_ar_light.png"))
            set_prefs(page, "en", "dark")

            page.fill('[data-testid="folder-context-input"]', str(folder))
            page.click('[data-testid="folder-context-use"]')
            page.wait_for_function(
                "document.getElementById('folder-chip-label').textContent.includes('momkin-workspace')",
                timeout=10000,
            )
            page.wait_for_timeout(450)
            facts["workspace"]["folder_chosen"] = True
            facts["workspace"]["folder_root"] = page.text_content('[data-testid="code-folder-root"]').strip()
            facts["workspace"]["folder_inside_chosen_base"] = str(folder).lower() in facts["workspace"]["folder_root"].lower()
            facts["captures"].append(capture(hwnd, out / "08_code_folder_chosen_en_dark.png"))

            # Write inside the folder through the one Tools area and read it via preview.
            page.click('[data-testid="nav-tools"]')
            page.click('[data-testid="seg-files"]')
            page.wait_for_selector('[data-testid="new-file-path"]', timeout=8000)
            content = "# Hello from Momkin desktop\nLine two inside the folder\nLine three: \u0645\u0631\u062d\u0628\u0627"
            page.fill('[data-testid="new-file-path"]', "notes/hello.md")
            page.fill('[data-testid="new-file-content"]', content)
            page.click('[data-testid="write-file-btn"]')
            page.wait_for_function(
                "document.querySelector('[data-testid=write-status]').textContent.includes('notes/hello.md')",
                timeout=10000,
            )
            facts["workspace"]["write_status"] = page.text_content('[data-testid="write-status"]')
            page.click('[data-testid="file-row"][data-path="notes"]')
            page.wait_for_timeout(350)
            page.click('[data-testid="file-row"][data-path="notes/hello.md"]')
            page.wait_for_selector('[data-testid="preview-code"]', timeout=10000)
            preview_text = page.text_content('[data-testid="preview-code"]')
            facts["preview"]["opened_path"] = page.text_content('[data-testid="preview-path"]')
            facts["preview"]["lines"] = page.locator('.code-line').count()
            facts["preview"]["has_content"] = "Line two inside the folder" in preview_text
            facts["preview"]["has_arabic_line"] = "\u0645\u0631\u062d\u0628\u0627" in preview_text
            facts["preview"]["wrap_before"] = page.get_attribute('[data-testid="preview-wrap"]', "aria-pressed")
            page.click('[data-testid="preview-wrap"]')
            facts["preview"]["wrap_after"] = page.get_attribute('[data-testid="preview-wrap"]', "aria-pressed")
            page.click('[data-testid="preview-wrap"]')
            page.click('[data-testid="preview-reload"]')
            page.wait_for_timeout(700)
            facts["preview"]["reload_kept_content"] = "Line two inside the folder" in (page.text_content('[data-testid="preview-code"]') or "")

            # Two tabs: write a second file, open it, then return to the first.
            page.click('[data-testid="seg-files"]')
            page.fill('[data-testid="new-file-path"]', "exports/second.txt")
            page.fill('[data-testid="new-file-content"]', "Second file inside the folder.\nTab two.")
            page.click('[data-testid="write-file-btn"]')
            page.wait_for_function(
                "document.querySelector('[data-testid=write-status]').textContent.includes('exports/second.txt')",
                timeout=10000,
            )
            page.click('[data-testid="files-crumb"] [data-testid="files-crumb-root"]')
            page.wait_for_timeout(300)
            page.click('[data-testid="file-row"][data-path="exports"]')
            page.wait_for_timeout(300)
            page.click('[data-testid="file-row"][data-path="exports/second.txt"]')
            page.wait_for_selector('[data-testid="preview-code"]', timeout=10000)
            page.wait_for_timeout(300)
            facts["preview"]["tabs_count"] = page.locator('[data-testid="preview-tab"]').count()
            facts["preview"]["second_path"] = page.text_content('[data-testid="preview-path"]')
            set_prefs(page, "en", "light")
            facts["captures"].append(capture(hwnd, out / "09_preview_second_file_en_light.png"))
            page.click('[data-testid="preview-tab"][data-path="notes/hello.md"]')
            page.wait_for_timeout(400)
            set_prefs(page, "ar", "dark")
            facts["captures"].append(capture(hwnd, out / "10_preview_first_tab_ar_dark.png"))
            facts["preview"]["returned_to_first_tab"] = page.text_content('[data-testid="preview-path"]') == "notes/hello.md"
            page.click('[data-testid="preview-tab"][data-path="exports/second.txt"] [data-testid="preview-tab-close"]')
            page.wait_for_timeout(250)
            facts["preview"]["tabs_after_close"] = page.locator('[data-testid="preview-tab"]').count()

            # Outside path: refused until explicit approval (denied here).
            set_prefs(page, "en", "dark")
            page.click('[data-testid="seg-terminal"]')
            page.wait_for_selector('[data-testid="outside-path"]', timeout=8000)
            page.fill('[data-testid="outside-path"]', str(outside))
            page.click('[data-testid="try-read-outside"]')
            page.wait_for_selector('[data-testid="pending-permissions"] .perm-card', timeout=10000)
            target = page.text_content('[data-testid="permission-target"]').strip()
            res = page.text_content('[data-testid="outside-result"]') or ""
            facts["outside"]["path"] = str(outside)
            facts["outside"]["pending_target_matches_exact_path"] = target == str(outside)
            facts["outside"]["secret_not_read_before_approval"] = "OUTSIDE-SECRET" not in res
            facts["outside"]["result_before"] = res
            facts["captures"].append(capture(hwnd, out / "11_outside_permission_pending_en_dark.png"))
            set_prefs(page, "ar", "light")
            facts["captures"].append(capture(hwnd, out / "12_outside_permission_pending_ar_light.png"))
            set_prefs(page, "en", "dark")
            page.click('[data-testid="permission-deny"]')
            page.wait_for_timeout(650)
            res2 = page.text_content('[data-testid="outside-result"]') or ""
            facts["outside"]["denied_result"] = res2
            facts["outside"]["secret_not_read_after_deny"] = "OUTSIDE-SECRET" not in res2
            facts["captures"].append(capture(hwnd, out / "13_outside_denied_en_dark.png"))

            # Density from the real webview DOM.
            facts["density"] = page.evaluate("""() => {
              const css = (sel) => getComputedStyle(document.querySelector(sel));
              const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
              const nav = [...document.querySelectorAll('.nav-row')].map(x => x.dataset.nav);
              return {
                viewport: { w: innerWidth, h: innerHeight },
                sidebar: rect('[data-testid="sidebar"]'),
                navRow: rect('[data-testid="nav-assistant"]'),
                navRows: nav,
                toolsEntries: nav.filter(x => x === 'tools').length,
                toolsPane: rect('[data-testid="tools-pane"]'),
                toolsPaneCount: document.querySelectorAll('[data-testid="tools-pane"]').length,
                composer: rect('[data-testid="composer"]'),
                composerMinHeight: css('[data-testid="composer"]').minHeight,
                baseFont: css('body').fontSize,
                segment: rect('[data-testid="seg-files"]'),
                overflowX: document.documentElement.scrollWidth > innerWidth,
                dir: document.documentElement.dir,
                theme: document.documentElement.getAttribute('data-theme')
              };
            }""")

            if not args.keep_signed_in:
                page.click('[data-testid="sign-out"]')
                page.wait_for_selector('[data-testid="auth-screen"]:not(.hidden)', timeout=10000)
                facts["keychain"]["auth_screen_after_sign_out"] = page.is_visible('[data-testid="auth-screen"]')
                facts["keychain"]["present_after_sign_out"] = keychain_present()
            browser.close()

        checks = {
            "native_window_launched": True,
            "no_menu_bar": facts["window"]["no_menu_bar"],
            "native_caption": facts["window"]["has_native_caption"],
            "auth_code_format": len(facts["auth"]["user_code"]) == 9 and facts["auth"]["user_code"][4] == "-",
            "no_password_in_desktop": facts["auth"]["no_password_input_in_desktop"],
            "no_folder_gate_before_sign_in": facts["auth"]["no_folder_prompt_before_sign_in"],
            "browser_showed_same_code": facts["browser"]["same_code_on_browser"],
            "browser_approved": facts["browser"]["approved_shown"],
            "desktop_signed_in": facts["auth"]["signed_in_desktop"],
            "account_matches": facts["auth"]["account_matches"],
            "keychain_has_session": facts["keychain"]["present_after_sign_in"],
            "tokens_not_in_web_storage": facts["keychain"]["tokens_not_in_localStorage"],
            "lands_on_assistant": facts["workspace"]["lands_on_assistant"],
            "folder_question_in_context": facts["workspace"]["folder_question_in_context"],
            "folder_chosen_inside_base": facts["workspace"]["folder_inside_chosen_base"],
            "wrote_inside": "notes/hello.md" in facts["workspace"]["write_status"],
            "preview_content": facts["preview"]["has_content"] and facts["preview"]["has_arabic_line"],
            "preview_wrap_toggle": facts["preview"]["wrap_before"] != facts["preview"]["wrap_after"],
            "preview_reload": facts["preview"]["reload_kept_content"],
            "preview_tabs": facts["preview"]["tabs_count"] == 2 and facts["preview"]["returned_to_first_tab"],
            "outside_pending_exact_path": facts["outside"]["pending_target_matches_exact_path"],
            "outside_not_read_before_approval": facts["outside"]["secret_not_read_before_approval"],
            "outside_not_read_after_deny": facts["outside"]["secret_not_read_after_deny"],
            "one_tools_area": facts["density"]["toolsEntries"] == 1 and facts["density"]["toolsPaneCount"] == 1,
            "density_ok": (
                facts["density"]["sidebar"]["w"] == 240
                and facts["density"]["navRow"]["h"] == 32
                and facts["density"]["toolsPane"]["w"] == 360
                and facts["density"]["composerMinHeight"] == "56px"
                and facts["density"]["baseFont"] == "13px"
                and facts["density"]["segment"]["h"] == 28
                and not facts["density"]["overflowX"]
            ),
        }
        if not args.keep_signed_in:
            checks["sign_out_clears_keychain"] = not facts["keychain"]["present_after_sign_out"]
        facts["checks"] = checks
        facts["all_checks_pass"] = all(bool(v) for v in checks.values())
        facts["finished_at_utc"] = utcnow()
        (out / "facts.json").write_text(json.dumps(facts, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps({"all_checks_pass": facts["all_checks_pass"], "failed": [k for k, v in checks.items() if not v],
                          "captures": len(facts["captures"]), "out": str(out)}, ensure_ascii=False))
        return 0 if facts["all_checks_pass"] else 1
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


def playwright_browser_context(pw, locale="en", theme="light"):
    local = os.environ.get("LOCALAPPDATA", "")
    exe = None
    for cand in (
        os.environ.get("MOMKIN_CHROMIUM"),
        os.path.join(local, "ms-playwright", "chromium-1259", "chrome-win64", "chrome.exe"),
        os.path.join(local, "ms-playwright", "chromium-1255", "chrome-win64", "chrome.exe"),
        os.path.join(local, "ms-playwright", "chromium-1248", "chrome-win64", "chrome.exe"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    ):
        if cand and os.path.exists(cand):
            exe = cand
            break
    global _pw_browser
    browser = getattr(playwright_browser_context, "_browser", None)
    if browser is None:
        browser = pw.chromium.launch(headless=True, executable_path=exe) if exe else pw.chromium.launch(headless=True)
        playwright_browser_context._browser = browser
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="en-US", timezone_id="Africa/Tripoli")
    ctx.add_init_script(
        "(function(){ try { localStorage.setItem('momkin_locale', " + json.dumps(locale) +
        "); localStorage.setItem('momkin-theme', " + json.dumps(theme) +
        "); localStorage.setItem('momkin_cookie_notice', 'dismissed'); } catch(e) {} })();"
    )
    return ctx


if __name__ == "__main__":
    raise SystemExit(main())
