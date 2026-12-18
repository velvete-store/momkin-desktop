#!/usr/bin/env python3
"""OC 1.1.304 - LIVE proof of the corrected native Momkin desktop shell.

Launches the real Tauri window (rebuilt 1.1.304 exe), signs in through the LIVE
browser device-code flow on momkin.ly/device (ONE code display on both sides),
proves product workspace names from the authority, thin sanctioned icon stroke,
in-turn permission approve AND deny branches with real Rust permissions,
workspace-local agent continuation, reachable log, `/` skills/tools invocation,
preview tabs/meta, and density on the real webview. OS window captures are
DPI-aware; every fact goes to facts.json.

Credentials come from env ONLY (MOMKIN_PRODUCT_EMAIL / MOMKIN_PRODUCT_PASS).
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import shutil
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from oc11303_desktop_live_proof import (  # noqa: E402
    capture,
    center_in_workarea,
    clear_keychain,
    find_hwnd,
    keychain_present,
    playwright_browser_context,
    set_prefs,
    user32,
    utcnow,
)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--exe", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--cdp-port", type=int, default=9344)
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
        "exe": str(args.exe),
        "window": {}, "auth": {}, "browser": {}, "names": {}, "keychain": {},
        "workspace": {}, "preview": {}, "permission": {}, "tools": {},
        "density": {}, "captures": [], "checks": {}, "errors": [],
    }
    cfg = pathlib.Path(os.environ["APPDATA"]) / "ly.momkin.desktop" / "workspace.json"
    if cfg.exists():
        cfg.unlink()
    clear_keychain()
    facts["keychain"]["present_after_reset"] = keychain_present()

    tmp = pathlib.Path(os.environ["TEMP"]) / "oc11304_live"
    shutil.rmtree(tmp, ignore_errors=True)
    folder = tmp / "project-folder"
    folder.mkdir(parents=True)
    outside_ok = tmp / "outside-approve.txt"
    outside_ok.write_text("OUTSIDE-APPROVED-LIVE-PROOF", encoding="utf-8")
    outside_secret = tmp / "outside-secret.txt"
    outside_secret.write_text("OUTSIDE-SECRET-LIVE-PROOF", encoding="utf-8")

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
            facts["auth"]["code_occurrences_on_desktop"] = page.evaluate(
                "(code) => (document.body.innerText.match(new RegExp(code, 'g')) || []).length", code
            )
            facts["auth"]["desktop_shows_code_once"] = facts["auth"]["code_occurrences_on_desktop"] == 1
            page.wait_for_timeout(900)
            facts["captures"].append(capture(hwnd, out / "01_auth_code_once.png"))

            # LIVE browser approval
            bctx = playwright_browser_context(pw, locale="en", theme="light")
            bpage = bctx.new_page()
            bpage.goto("https://momkin.ly/device?code=" + code, wait_until="domcontentloaded", timeout=60000)
            bpage.wait_for_selector('[data-testid="device-page"]', timeout=45000)
            bpage.wait_for_timeout(700)
            bpage.screenshot(path=str(out / "device_01_live_signin.png"))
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
            # SSR HTML shows the form before React hydrates; clicking submit
            # ahead of hydration triggers a native form reload (no POST) which
            # looked like an intermittent approve timeout. Wait for hydration.
            bpage.wait_for_function(
                "() => { const b = document.querySelector('[data-testid=\"device-approve\"]'); return !!(b && Object.keys(b).some((k) => k.startsWith('__reactProps'))); }",
                timeout=30000,
            )
            bpage.wait_for_timeout(600)
            browser_code = (bpage.input_value('[data-testid="device-code-input"]') or "").strip()
            facts["browser"]["code"] = browser_code
            facts["browser"]["same_code_on_browser"] = browser_code == code
            facts["browser"]["old_duplicate_code_node_count"] = bpage.locator('[data-testid="device-code"]').count()
            facts["browser"]["code_inputs_with_code"] = bpage.evaluate(
                "(code) => [...document.querySelectorAll('input')].filter(i => (i.value || '').trim() === code).length", code
            )
            facts["browser"]["browser_shows_code_once"] = (
                facts["browser"]["old_duplicate_code_node_count"] == 0
                and facts["browser"]["code_inputs_with_code"] == 1
            )
            facts["browser"]["signed_in_as"] = bpage.text_content('[data-testid="device-signed-in-as"]')
            bpage.screenshot(path=str(out / "device_02_live_approval_one_code.png"))
            bpage.click('[data-testid="device-approve"]')
            bpage.wait_for_selector('[data-testid="device-approved"]', timeout=30000)
            bpage.screenshot(path=str(out / "device_03_live_approved.png"))
            facts["browser"]["approved_shown"] = bpage.locator('[data-testid="device-approved"]').count() > 0
            bctx.close()

            page.wait_for_selector('[data-testid="workspace"]:not(.hidden)', timeout=30000)
            page.wait_for_timeout(900)
            facts["auth"]["signed_in_desktop"] = page.is_visible('[data-testid="workspace"]')
            facts["auth"]["account_email"] = page.text_content('[data-testid="account-email"]')
            facts["auth"]["account_matches"] = facts["auth"]["account_email"].strip().lower() == email.lower()
            storage_keys = page.evaluate("Object.keys(localStorage)")
            session_keys = page.evaluate("Object.keys(sessionStorage)")
            facts["keychain"]["desktop_localStorage_keys"] = storage_keys
            facts["keychain"]["tokens_not_in_localStorage"] = all(
                "token" not in k.lower() and "momkin_access" not in k.lower() for k in storage_keys + session_keys
            )
            facts["keychain"]["present_after_sign_in"] = keychain_present()
            facts["keychain"]["target"] = "session.ly.momkin.desktop"

            # Names + four configs
            for loc in ("en", "ar"):
                set_prefs(page, loc, "light")
                facts["names"][loc] = page.evaluate("""() => ({
                  chat: document.querySelector('[data-testid="nav-assistant"]').innerText.trim(),
                  code: document.querySelector('[data-testid="nav-code"]').innerText.trim(),
                  title: document.querySelector('[data-testid="view-title"]').textContent.trim(),
                })""")
                facts["captures"].append(capture(hwnd, out / f"02_workspace_{loc}_light.png"))
            combos = [("ar", "dark", "03_workspace_ar_dark.png"), ("en", "dark", "04_workspace_en_dark.png")]
            for loc, theme, fname in combos:
                set_prefs(page, loc, theme)
                facts["captures"].append(capture(hwnd, out / fname))

            # Code folder in context
            set_prefs(page, "en", "dark")
            page.click('[data-testid="nav-code"]')
            page.wait_for_selector('[data-testid="folder-context-input"]', timeout=8000)
            facts["workspace"]["folder_question_in_context"] = page.is_visible('[data-testid="folder-context-input"]')
            facts["captures"].append(capture(hwnd, out / "05_code_folder_question_en_dark.png"))
            page.fill('[data-testid="folder-context-input"]', str(folder))
            page.click('[data-testid="folder-context-use"]')
            page.wait_for_function("document.getElementById('folder-chip-label').textContent.includes('momkin-workspace')", timeout=10000)
            page.wait_for_timeout(450)
            facts["workspace"]["folder_chosen"] = True
            facts["workspace"]["folder_root"] = page.text_content('[data-testid="code-folder-root"]').strip()
            facts["workspace"]["folder_inside_chosen_base"] = str(folder).lower() in facts["workspace"]["folder_root"].lower()

            # Write inside + preview
            page.click('[data-testid="nav-tools"]')
            page.click('[data-testid="seg-files"]')
            page.wait_for_selector('[data-testid="new-file-path"]', timeout=8000)
            content = "# Hello from Momkin desktop\nLine two inside the folder\nLine three: \u0645\u0631\u062d\u0628\u0627"
            page.fill('[data-testid="new-file-path"]', "notes/hello.md")
            page.fill('[data-testid="new-file-content"]', content)
            page.click('[data-testid="write-file-btn"]')
            page.wait_for_function("document.querySelector('[data-testid=write-status]').textContent.includes('notes/hello.md')", timeout=10000)
            page.click('[data-testid="file-row"][data-path="notes"]')
            page.wait_for_timeout(350)
            page.click('[data-testid="file-row"][data-path="notes/hello.md"]')
            page.wait_for_selector('[data-testid="preview-code"]', timeout=10000)
            preview_text = page.text_content('[data-testid="preview-code"]')
            facts["preview"]["opened_path"] = page.text_content('[data-testid="preview-path"]')
            facts["preview"]["lines"] = page.locator('.code-line').count()
            facts["preview"]["has_content"] = "Line two inside the folder" in preview_text
            facts["preview"]["has_arabic_line"] = "\u0645\u0631\u062d\u0628\u0627" in preview_text
            facts["preview"]["meta"] = page.inner_text('[data-testid="preview-meta"]')
            facts["preview"]["tab_bar_h"] = round(page.locator('[data-testid="preview-tabs"]').bounding_box()["height"], 2)
            facts["preview"]["tab_h"] = round(page.locator('[data-testid="preview-tab"]').first.bounding_box()["height"], 2)
            facts["preview"]["close"] = page.locator('[data-testid="preview-tab-close"]').first.bounding_box()
            facts["preview"]["wrap_before"] = page.get_attribute('[data-testid="preview-wrap"]', "aria-pressed")
            page.click('[data-testid="preview-wrap"]')
            facts["preview"]["wrap_after"] = page.get_attribute('[data-testid="preview-wrap"]', "aria-pressed")
            page.click('[data-testid="preview-wrap"]')
            page.click('[data-testid="preview-reload"]')
            page.wait_for_timeout(700)
            facts["preview"]["reload_kept_content"] = "Line two inside the folder" in (page.text_content('[data-testid="preview-code"]') or "")
            facts["captures"].append(capture(hwnd, out / "06_preview_hello_en_dark.png"))

            # write second file inside and open as second tab
            page.click('[data-testid="seg-files"]')
            page.fill('[data-testid="new-file-path"]', "exports/second.txt")
            page.fill('[data-testid="new-file-content"]', "Second file inside the folder.\nTab two.")
            page.click('[data-testid="write-file-btn"]')
            page.wait_for_function("document.querySelector('[data-testid=write-status]').textContent.includes('exports/second.txt')", timeout=10000)
            page.click('[data-testid="files-crumb"] [data-testid="files-crumb-root"]')
            page.wait_for_timeout(300)
            page.click('[data-testid="file-row"][data-path="exports"]')
            page.wait_for_timeout(300)
            page.click('[data-testid="file-row"][data-path="exports/second.txt"]')
            page.wait_for_selector('[data-testid="preview-code"]', timeout=10000)
            page.wait_for_timeout(300)
            facts["preview"]["tabs_count"] = page.locator('[data-testid="preview-tab"]').count()
            page.click('[data-testid="preview-tab"][data-path="notes/hello.md"]')
            page.wait_for_timeout(350)
            facts["preview"]["returned_to_first_tab"] = page.text_content('[data-testid="preview-path"]') == "notes/hello.md"
            facts["captures"].append(capture(hwnd, out / "07_preview_two_tabs_en_dark.png"))

            # ---- In-turn permission: APPROVE branch (read outside approved file) ----
            set_prefs(page, "en", "dark")
            page.click('[data-testid="composer-input"]')
            page.fill('[data-testid="composer-input"]', "read " + str(outside_ok))
            page.press('[data-testid="composer-input"]', "Enter")
            page.wait_for_selector('#thread-code [data-testid="turn-permission-card"][data-status="pending"]', timeout=10000)
            pend = page.locator('#thread-code [data-testid="turn-permission-card"][data-status="pending"]').first
            turn1 = page.locator('#thread-code [data-testid="agent-turn"]').nth(0)
            facts["permission"]["approve_sidebar_pending_host"] = page.locator('[data-testid="pending-permissions"]').count()
            facts["permission"]["approve_sidebar_cards"] = page.locator('[data-testid="tools-pane"] [data-testid="turn-permission-card"], [data-testid="tools-pane"] .perm-card').count()
            facts["permission"]["approve_inline_in_turn"] = turn1.locator('[data-testid="turn-permission-card"]').count()
            facts["permission"]["approve_target"] = pend.locator('[data-testid="permission-target"]').text_content().strip()
            facts["permission"]["approve_target_exact"] = facts["permission"]["approve_target"] == str(outside_ok)
            facts["permission"]["approve_secret_absent_before"] = "OUTSIDE-APPROVED-LIVE-PROOF" not in page.inner_text("body")
            facts["permission"]["activity_trigger_h"] = round(turn1.locator('[data-testid="activity-trigger"]').bounding_box()["height"], 2)
            facts["permission"]["activity_open_pending"] = turn1.locator('[data-testid="activity-group"]').get_attribute("data-open")
            facts["captures"].append(capture(hwnd, out / "08_approve_pending_en_dark.png"))
            set_prefs(page, "ar", "light")
            page.wait_for_timeout(250)
            facts["permission"]["pending_survives_locale_switch"] = page.locator('#thread-code [data-testid="turn-permission-card"][data-status="pending"]').count() == 1
            facts["permission"]["pending_reason_ar"] = page.locator('#thread-code [data-testid="turn-permission-card"][data-status="pending"] .perm-reason').first.text_content()
            facts["captures"].append(capture(hwnd, out / "09_approve_pending_ar_light.png"))
            set_prefs(page, "en", "dark")
            page.wait_for_timeout(200)
            page.locator('#thread-code [data-testid="turn-permission-card"][data-status="pending"] [data-testid="permission-allow-once"]').first.click()
            page.wait_for_function("() => (document.querySelector('#thread-code') || {}).innerText.includes('OUTSIDE-APPROVED-LIVE-PROOF')", timeout=12000)
            facts["permission"]["approve_answer"] = turn1.locator('[data-testid="turn-answer"]').inner_text()
            facts["permission"]["approve_result_badge"] = turn1.locator('[data-testid="permission-result"]').text_content()
            facts["permission"]["approve_row_status"] = turn1.locator('[data-testid="tool-row"]').first.get_attribute("data-status")
            facts["permission"]["approve_activity_open_after"] = turn1.locator('[data-testid="activity-group"]').get_attribute("data-open")
            facts["permission"]["approve_activity_title"] = turn1.locator('[data-testid="activity-title"]').text_content()
            facts["captures"].append(capture(hwnd, out / "10_approve_done_en_dark.png"))

            # ---- DENY branch (read outside secret denied -> workspace-local alternative) ----
            page.click('[data-testid="composer-input"]')
            page.fill('[data-testid="composer-input"]', "read " + str(outside_secret))
            page.press('[data-testid="composer-input"]', "Enter")
            page.wait_for_selector('#thread-code [data-testid="turn-permission-card"][data-status="pending"]', timeout=10000)
            turn2 = page.locator('#thread-code [data-testid="agent-turn"]').nth(1)
            facts["permission"]["deny_target"] = turn2.locator('[data-testid="permission-target"]').text_content().strip()
            facts["permission"]["deny_target_exact"] = facts["permission"]["deny_target"] == str(outside_secret)
            facts["permission"]["deny_inline_in_turn"] = turn2.locator('[data-testid="turn-permission-card"]').count()
            facts["permission"]["deny_secret_absent_before"] = "OUTSIDE-SECRET" not in page.inner_text("body")
            page.locator('#thread-code [data-testid="turn-permission-card"][data-status="pending"] [data-testid="permission-deny"]').first.click()
            page.wait_for_function("() => { const t = document.querySelectorAll('#thread-code [data-testid=\"agent-turn\"]')[1]; return t && t.innerText.includes('checked inside your workspace'); }", timeout=12000)
            facts["permission"]["deny_answer"] = turn2.locator('[data-testid="turn-answer"]').inner_text()
            facts["permission"]["deny_result_badge"] = turn2.locator('[data-testid="permission-result"]').text_content()
            facts["permission"]["deny_rows"] = [
                {"kind": turn2.locator('[data-testid="tool-row"]').nth(i).get_attribute("data-kind"),
                 "status": turn2.locator('[data-testid="tool-row"]').nth(i).get_attribute("data-status")}
                for i in range(turn2.locator('[data-testid="tool-row"]').count())
            ]
            facts["permission"]["deny_secret_absent_after"] = "OUTSIDE-SECRET" not in page.inner_text("body")
            facts["permission"]["deny_activity_title"] = turn2.locator('[data-testid="activity-title"]').text_content()
            facts["captures"].append(capture(hwnd, out / "11_deny_done_en_dark.png"))

            # Log reachable in Tools -> Terminal
            page.click('[data-testid="seg-terminal"]')
            page.wait_for_timeout(300)
            facts["permission"]["log_text"] = page.inner_text('[data-testid="perm-log"]')
            facts["permission"]["log_has_approved"] = "approved" in facts["permission"]["log_text"] and str(outside_ok) in facts["permission"]["log_text"]
            facts["permission"]["log_has_denied"] = "denied" in facts["permission"]["log_text"] and str(outside_secret) in facts["permission"]["log_text"]
            facts["permission"]["tools_pane_no_cards"] = page.locator('[data-testid="tools-pane"] [data-testid="turn-permission-card"], [data-testid="tools-pane"] .perm-card').count() == 0
            facts["captures"].append(capture(hwnd, out / "12_tools_log_en_dark.png"))
            page.click('[data-testid="seg-files"]')

            # ---- Composer slash: tool invocation asks in-turn (denied, nothing installed) ----
            page.fill('[data-testid="composer-input"]', "/")
            page.wait_for_selector('[data-testid="slash-group-skill"]', timeout=8000)
            page.wait_for_selector('[data-testid="slash-group-tool"]', timeout=8000)
            facts["tools"]["slash_group_skills"] = page.locator('[data-testid="slash-group-skill"]').count()
            facts["tools"]["slash_group_tools"] = page.locator('[data-testid="slash-group-tool"]').count()
            facts["captures"].append(capture(hwnd, out / "13_slash_menu_en_dark.png"))
            page.fill('[data-testid="composer-input"]', "/git")
            page.wait_for_selector('[data-testid="slash-item-git"]', timeout=8000)
            facts["tools"]["slash_filtered_tool_group"] = page.locator('[data-testid="slash-group-tool"]').count()
            facts["tools"]["slash_filtered_git_item"] = page.locator('[data-testid="slash-item-git"]').count()
            page.press('[data-testid="composer-input"]', "Enter")
            page.wait_for_selector('[data-testid="composer-chip-tool-git"]', timeout=5000)
            facts["tools"]["tool_chip_added"] = page.locator('[data-testid="composer-chip-tool-git"]').is_visible()
            page.click('[data-testid="send-btn"]')
            page.wait_for_selector('#thread-code [data-testid="turn-permission-card"][data-status="pending"]', timeout=10000)
            turn3 = page.locator('#thread-code [data-testid="agent-turn"]').nth(2)
            facts["tools"]["install_pending_target"] = turn3.locator('[data-testid="permission-target"]').text_content().strip()
            facts["tools"]["install_pending_reason"] = turn3.locator(".perm-reason").text_content()
            facts["tools"]["install_no_session_button"] = turn3.locator('[data-testid="permission-allow-session"]').count() == 0
            facts["captures"].append(capture(hwnd, out / "14_tool_install_ask_en_dark.png"))
            page.locator('#thread-code [data-testid="turn-permission-card"][data-status="pending"] [data-testid="permission-deny"]').first.click()
            page.wait_for_function("() => { const t = document.querySelectorAll('#thread-code [data-testid=\"agent-turn\"]')[2]; return t && t.innerText.includes('checked inside your workspace'); }", timeout=12000)
            facts["tools"]["install_deny_answer"] = turn3.locator('[data-testid="turn-answer"]').inner_text()
            facts["tools"]["install_not_run"] = "install command finished" not in turn3.inner_text()
            facts["tools"]["install_deny_badge"] = turn3.locator('[data-testid="permission-result"]').text_content()
            facts["captures"].append(capture(hwnd, out / "15_tool_deny_en_dark.png"))

            # Skill directive chip
            page.fill('[data-testid="composer-input"]', "/code-build")
            page.wait_for_selector('[data-testid="slash-item-code-build"]', timeout=8000)
            page.press('[data-testid="composer-input"]', "Enter")
            page.wait_for_selector('[data-testid="composer-chip-skill-code-build"]', timeout=5000)
            page.click('[data-testid="send-btn"]')
            page.wait_for_function("() => { const t = document.querySelectorAll('#thread-code [data-testid=\"agent-turn\"]')[3]; return t && t.innerText.includes('Skill directive'); }", timeout=10000)
            turn4 = page.locator('#thread-code [data-testid="agent-turn"]').nth(3)
            facts["tools"]["skill_answer"] = turn4.locator('[data-testid="turn-answer"]').inner_text()
            facts["tools"]["skill_row_status"] = turn4.locator('[data-testid="tool-row"]').first.get_attribute("data-status")
            facts["captures"].append(capture(hwnd, out / "16_skill_directive_en_dark.png"))

            # ---- Icon stroke + density from real webview DOM ----
            facts["density"] = page.evaluate("""() => {
              const css = (sel) => getComputedStyle(document.querySelector(sel));
              const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
              const nav = [...document.querySelectorAll('.nav-row')].map(x => x.dataset.nav);
              const icons = [...document.querySelectorAll('svg.ic')].map((svg) => {
                const r = svg.getBoundingClientRect();
                if (!r || r.width <= 0) return null;
                const vb = svg.viewBox.baseVal.width || 24;
                const cs = getComputedStyle(svg);
                return { w: r.width, attr: parseFloat(svg.getAttribute('stroke-width') || '0'), computed: parseFloat(cs.strokeWidth || '0'), effective: parseFloat(cs.strokeWidth || '0') * r.width / vb };
              }).filter(Boolean);
              return {
                viewport: { w: innerWidth, h: innerHeight },
                sidebar: rect('[data-testid="sidebar"]'),
                navRow: rect('[data-testid="nav-assistant"]'),
                navRows: nav,
                toolsEntries: nav.filter(x => x === 'tools').length,
                toolsPane: rect('[data-testid="tools-pane"]'),
                toolsPaneCount: document.querySelectorAll('[data-testid="tools-pane"]').length,
                composer: rect('[data-testid="composer"]'),
                composerBar: rect('.composer-bar'),
                composerMinHeight: css('[data-testid="composer"]').minHeight,
                baseFont: css('body').fontSize,
                segment: rect('[data-testid="seg-files"]'),
                overflowX: document.documentElement.scrollWidth > innerWidth,
                iconCount: icons.length,
                iconEffectiveMin: Math.min(...icons.map(i => i.effective)),
                iconEffectiveMax: Math.max(...icons.map(i => i.effective)),
                iconAttrMin: Math.min(...icons.map(i => i.attr)),
                iconAttrMax: Math.max(...icons.map(i => i.attr)),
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
            "desktop_shows_code_once": facts["auth"]["desktop_shows_code_once"],
            "no_password_in_desktop": facts["auth"]["no_password_input_in_desktop"],
            "no_folder_gate_before_sign_in": facts["auth"]["no_folder_prompt_before_sign_in"],
            "browser_showed_same_code": facts["browser"]["same_code_on_browser"],
            "browser_shows_code_once": facts["browser"]["browser_shows_code_once"],
            "browser_approved": facts["browser"]["approved_shown"],
            "desktop_signed_in": facts["auth"]["signed_in_desktop"],
            "account_matches": facts["auth"]["account_matches"],
            "keychain_has_session": facts["keychain"]["present_after_sign_in"],
            "tokens_not_in_web_storage": facts["keychain"]["tokens_not_in_localStorage"],
            "names_en": facts["names"].get("en", {}).get("chat") == "Munjaz" and facts["names"].get("en", {}).get("code") == "Developer",
            "names_ar": facts["names"].get("ar", {}).get("chat") == "\u0645\u064f\u0646\u062c\u0632" and facts["names"].get("ar", {}).get("code") == "\u0645\u0637\u0648\u0651\u0631",
            "folder_question_in_context": facts["workspace"]["folder_question_in_context"],
            "folder_chosen_inside_base": facts["workspace"]["folder_inside_chosen_base"],
            "preview_content": facts["preview"]["has_content"] and facts["preview"]["has_arabic_line"],
            "preview_tabs_bar_32": facts["preview"]["tab_bar_h"] == 32 and facts["preview"]["tab_h"] == 28 and round(facts["preview"]["close"]["width"]) == 20,
            "preview_wrap_toggle": facts["preview"]["wrap_before"] != facts["preview"]["wrap_after"],
            "preview_reload": facts["preview"]["reload_kept_content"],
            "preview_tabs": facts["preview"]["tabs_count"] == 2 and facts["preview"]["returned_to_first_tab"],
            "permission_sidebar_removed": facts["permission"]["approve_sidebar_pending_host"] == 0 and facts["permission"]["approve_sidebar_cards"] == 0 and facts["permission"]["tools_pane_no_cards"],
            "permission_inline_in_turn": facts["permission"]["approve_inline_in_turn"] == 1 and facts["permission"]["deny_inline_in_turn"] == 1,
            "permission_activity_28px_open": facts["permission"]["activity_trigger_h"] == 28 and facts["permission"]["activity_open_pending"] == "true",
            "approve_target_exact": facts["permission"]["approve_target_exact"] and facts["permission"]["approve_secret_absent_before"],
            "approve_continues_with_result": "OUTSIDE-APPROVED-LIVE-PROOF" in facts["permission"]["approve_answer"] and facts["permission"]["approve_result_badge"] == "Allowed once",
            "approve_settles_done": facts["permission"]["approve_row_status"] == "done" and facts["permission"]["approve_activity_open_after"] == "false" and "Read files (1)" in facts["permission"]["approve_activity_title"],
            "pending_localized_on_switch": facts["permission"]["pending_survives_locale_switch"] and "\u0642\u0631\u0627\u0621\u0629" in facts["permission"]["pending_reason_ar"],
            "deny_target_exact": facts["permission"]["deny_target_exact"],
            "deny_continues_alternative": facts["permission"]["deny_result_badge"] == "Denied" and "checked inside your workspace" in facts["permission"]["deny_answer"] and ("notes/" in facts["permission"]["deny_answer"] or "exports/" in facts["permission"]["deny_answer"]),
            "deny_secret_never_read": facts["permission"]["deny_secret_absent_before"] and facts["permission"]["deny_secret_absent_after"],
            "deny_rows_status": facts["permission"]["deny_rows"] == [{"kind": "read", "status": "denied"}, {"kind": "list", "status": "done"}],
            "deny_summary_excludes_denied": "Checked workspace" in facts["permission"]["deny_activity_title"] and "Read files" not in facts["permission"]["deny_activity_title"],
            "log_reachable": facts["permission"]["log_has_approved"] and facts["permission"]["log_has_denied"],
            "slash_menu_groups": facts["tools"]["slash_group_skills"] == 1 and facts["tools"]["slash_group_tools"] == 1 and facts["tools"]["slash_filtered_tool_group"] == 1 and facts["tools"]["slash_filtered_git_item"] == 1 and facts["tools"]["tool_chip_added"],
            "tool_asks_in_turn": facts["tools"]["install_pending_target"].startswith("winget install Git") and facts["tools"]["install_no_session_button"] and "Install Git" in facts["tools"]["install_pending_reason"],
            "tool_deny_installs_nothing": facts["tools"]["install_deny_badge"] == "Denied" and facts["tools"]["install_not_run"] and "nothing was installed" in facts["tools"]["install_deny_answer"] and "checked inside your workspace" in facts["tools"]["install_deny_answer"],
            "skill_directive_on_turn": "Skill directive" in facts["tools"]["skill_answer"] and facts["tools"]["skill_row_status"] == "done",
            "one_tools_area": facts["density"]["toolsEntries"] == 1 and facts["density"]["toolsPaneCount"] == 1,
            "icons_thin_1_2": facts["density"]["iconCount"] > 8 and abs(facts["density"]["iconEffectiveMin"] - 1.2) < 0.02 and abs(facts["density"]["iconEffectiveMax"] - 1.2) < 0.02 and facts["density"]["iconAttrMin"] == 1.8 and facts["density"]["iconAttrMax"] == 1.8,
            "density_ok": (
                facts["density"]["sidebar"]["w"] == 240
                and facts["density"]["navRow"]["h"] == 32
                and facts["density"]["toolsPane"]["w"] == 360
                and facts["density"]["composerMinHeight"] == "56px"
                and facts["density"]["composerBar"]["h"] == 28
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
                          "checks": len(checks), "captures": len(facts["captures"]), "out": str(out)}, ensure_ascii=False))
        if not facts["all_checks_pass"]:
            for k, v in checks.items():
                if not v:
                    print("FAILED", k, json.dumps(facts, ensure_ascii=False)[:0])
        return 0 if facts["all_checks_pass"] else 1
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


if __name__ == "__main__":
    raise SystemExit(main())
