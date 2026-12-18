#!/usr/bin/env python3
"""OC 1.1.304 - desktop UI proof (bridge-stubbed) for the corrected desktop.

Proves the Master's P0 list and the P1.2 reference adoptions on the REAL
ui/index.html + ui/app.js + ui/authorities.generated.js:
  - product workspace names (مُنجز / مطوّر, Munjaz / Developer) from the web
    authority, no legacy labels;
  - thin sanctions icons: Tabler outline, duotone, 1.8 on 24 grid = 1.2px at 16;
  - permission is an in-turn question: no sidebar permission surface, inline
    card inside the agent turn, approve continues with the real result and
    deny continues with a workspace-local alternative; log stays reachable;
  - device code appears exactly once on the desktop auth screen;
  - activity group / tool-call rows (28px trigger, 200ms
    cubic-bezier(0.32,0.72,0,1), streaming open -> settled auto-collapse,
    manual disclosure preserved);
  - composer '/' skills & tools popover, directive chips, tool invocation asks
    in-turn, skill directive;
  - preview tabs/meta/close 20x20/wrap/scroll restore and palette file search.

Every fact is written to facts.json; exit code 1 if any assertion fails.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
UI = (ROOT / "ui" / "index.html").as_uri()

STUB = r'''
(() => {
  const mode = window.__OC_STUB__ || {};
  const root = mode.root === undefined ? 'C:\\Users\\HP\\Momkin\\my-project\\momkin-workspace' : mode.root;
  const state = { pending: [], log: [], grants: new Set(), once: new Set(), nextId: 1 };
  const entriesRoot = [
    { name: 'projects', path: 'projects', is_dir: true, size: 0 },
    { name: 'notes', path: 'notes', is_dir: true, size: 0 },
    { name: 'README.md', path: 'README.md', is_dir: false, size: 1400 },
  ];
  const entriesNotes = [{ name: 'hello.md', path: 'notes/hello.md', is_dir: false, size: 86 }];
  const catalogue = {
    version: '1.1.304', note: 'stub',
    tools: [
      { id: 'git', name: 'Git', category: 'code', does: 'Version control: clone, commit, branch and push repositories.', obtain: 'Windows: winget install Git.Git | macOS: brew install git', licence: 'GPL-2.0-only', risk_class: 'low', source_trust: 'official', probe: 'git', keywords: ['code', 'version', 'commit', 'git'] },
      { id: 'ffmpeg', name: 'FFmpeg', category: 'media', does: 'Convert and compress audio and video.', obtain: 'Windows: winget install Gyan.FFmpeg | macOS: brew install ffmpeg', licence: 'LGPL-2.1-only', risk_class: 'medium', source_trust: 'official', probe: 'ffmpeg', keywords: ['video', 'audio', 'convert'] },
    ],
    skills: [
      { id: 'code-build', name: 'Code build', category: 'code', does: 'Build and preview web pages and small apps inside the code workspace.', how: 'Built into Momkin; no install needed.', keywords: ['code', 'website', 'app', 'build', 'html'] },
      { id: 'business-tools', name: 'Business planning', category: 'business', does: 'Plan pricing, quotes, invoices and simple bookkeeping structures.', how: 'Built into Momkin; no install needed.', keywords: ['business', 'invoice', 'price'] },
    ],
  };
  const snapshot = () => ({
    mode: 'project',
    pending: state.pending.slice(),
    session_grants: [...state.grants],
    approved_once: [...state.once],
    log: state.log.slice(),
  });
  const logRow = (kind, target, outcome, detail) => {
    state.log.push({ at: String(Date.now()), mode: 'project', kind, target, outcome, detail: detail || '' });
  };
  const makePerm = (key, kind, target, reason, rememberable, risk, source) => {
    let row = state.pending.find((p) => p.key === key);
    if (!row) {
      row = { id: 'perm-' + (state.nextId++), key, kind, target, reason, source: source || null, risk_class: risk || null, mode: 'project', rememberable: Boolean(rememberable), requested_at: '0' };
      state.pending.push(row);
      logRow(kind, target, 'waiting_for_permission', reason);
    }
    return row;
  };
  const allowed = (key) => {
    if (state.once.has(key)) { state.once.delete(key); return true; }
    return state.grants.has(key);
  };
  const invoke = async (cmd, args) => {
    const a = args || {};
    if (cmd === 'auth_session') return mode.auth ? { id: 'u-demo', email: 'reader@momkin.ly', full_name: 'Momkin Reader', tier: 'pro', is_admin: false, is_verified: true } : null;
    if (cmd === 'auth_device_start') return { user_code: 'MOMK-2345', verification_uri: 'https://momkin.ly/device', verification_uri_complete: 'https://momkin.ly/device?code=MOMK-2345', expires_in: 600, interval: 5 };
    if (cmd === 'auth_device_poll') return { status: 'pending', expires_in: 590 };
    if (cmd === 'open_external_url') return true;
    if (cmd === 'auth_sign_out') return true;
    if (cmd === 'workspace_status') return { root, initialized: true, entries: [], missing: [] };
    if (cmd === 'workspace_list') return (a.rel === 'notes') ? entriesNotes : entriesRoot;
    if (cmd === 'workspace_preview') {
      if (a.rel === 'notes/hello.md') return { kind: 'text', ext: 'md', bytes: 86, mime: 'text/plain', content: '# Hello from Momkin desktop\n\nLine two inside the project folder.', data_url: null };
      const lines = [];
      for (let i = 1; i <= 70; i += 1) lines.push('Line ' + i + ' of the README preview. This line is long enough to test wrap and scrolling.');
      const content = '# README preview\n\n' + lines.join('\n');
      return { kind: 'text', ext: 'md', bytes: content.length, mime: 'text/plain', content, data_url: null };
    }
    if (cmd === 'workspace_write') return a.rel || 'notes/hello.md';
    if (cmd === 'workspace_set') return { root, initialized: true, entries: [], missing: [] };
    if (cmd === 'workspace_choose') return true;
    if (cmd === 'permission_state') return snapshot();
    if (cmd === 'mode_get') return 'project';
    if (cmd === 'mode_set') return snapshot();
    if (cmd === 'catalogue_list') return catalogue;
    if (cmd === 'workspace_read_external') {
      const path = String(a.path || '');
      const key = 'outside_read:' + path;
      if (!allowed(key)) {
        const row = makePerm(key, 'read_outside', path, 'Read the file at ' + path + ' because it is outside your project folder.', true, null, null);
        return { status: 'pending', permission: row, message: 'Waiting for your explicit permission.' };
      }
      logRow('read_outside', path, 'approved_and_allowed', 'read was explicitly permitted');
      const content = path.includes('outside.txt') ? 'OUTSIDE-SECRET-LIVE-PROOF\nsecond line' : 'SECOND-SECRET';
      return { status: 'done', path, content };
    }
    if (cmd === 'workspace_write_external') {
      const path = String(a.path || '');
      const key = 'outside_write:' + path;
      if (!allowed(key)) {
        const row = makePerm(key, 'write_outside', path, 'Write to ' + path + ' because it is outside your project folder.', true, null, null);
        return { status: 'pending', permission: row };
      }
      return { status: 'done', path };
    }
    if (cmd === 'run_command') {
      const command = String(a.command || '');
      const key = 'exec:' + command;
      if (!allowed(key)) {
        const row = makePerm(key, 'execute', command, 'Run this exact command: ' + command, true, 'command', null);
        return { status: 'pending', permission: row };
      }
      logRow('execute', command, 'ran_command', 'exit code 0; nothing ran without this approval');
      return { status: 'done', exit_code: 0, output: 'stub output for: ' + command };
    }
    if (cmd === 'install_tool') {
      const toolId = String(a.toolId || '');
      const tool = catalogue.tools.find((t) => t.id === toolId) || catalogue.tools[0];
      const command = toolId === 'ffmpeg' ? 'winget install Gyan.FFmpeg' : 'winget install Git.Git';
      const key = 'install:' + toolId;
      if (!allowed(key)) {
        const row = makePerm(key, 'install', command, 'Install ' + tool.name + ' (' + tool.category + ') so it can ' + tool.does + '. This runs the exact command shown; nothing installs without your approval.', false, tool.risk_class, 'official');
        return { status: 'pending', permission: row };
      }
      logRow('install', command, 'install_ran', 'explicitly approved install of ' + tool.name);
      return { status: 'done', exit_code: 0, output: 'stub install output', message: tool.name + ' install command finished. Licence: ' + tool.licence + '.' };
    }
    if (cmd === 'permission_respond') {
      const idx = state.pending.findIndex((p) => p.id === a.id);
      if (idx < 0) throw new Error('that permission request is no longer pending');
      const row = state.pending.splice(idx, 1)[0];
      if (a.allow) {
        if (a.remember) state.grants.add(row.key);
        state.once.add(row.key);
        logRow(row.kind, row.target, 'approved', a.remember ? 'approved for this session' : 'approved once for this exact action');
      } else {
        logRow(row.kind, row.target, 'denied', 'the user refused this action');
      }
      return snapshot();
    }
    return null;
  };
  window.__TAURI__ = { core: { invoke }, event: { listen: async () => () => {} } };
  window.__OC_TEST_STATE__ = state;
  try {
    localStorage.setItem('momkin_desktop_locale', mode.locale || 'en');
    localStorage.setItem('momkin_desktop_theme', mode.theme || 'light');
    localStorage.setItem('momkin_desktop_tools_width', '360');
  } catch (_) {}
})();
'''


def find_chromium() -> str | None:
    local = os.environ.get("LOCALAPPDATA", "")
    cands = [
        os.environ.get("MOMKIN_CHROMIUM"),
        os.path.join(local, "ms-playwright", "chromium-1259", "chrome-win64", "chrome.exe"),
        os.path.join(local, "ms-playwright", "chromium-1255", "chrome-win64", "chrome.exe"),
        os.path.join(local, "ms-playwright", "chromium-1248", "chrome-win64", "chrome.exe"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    ]
    for c in cands:
        if c and os.path.exists(c):
            return c
    return None


class Runner:
    def __init__(self, browser, out: Path):
        self.browser = browser
        self.out = out
        self.facts: dict = {"checks": {}, "captures": [], "metrics": {}, "errors": []}
        self.failures: list[str] = []

    def check(self, name: str, cond: bool, detail=None) -> bool:
        self.facts["checks"][name] = {"pass": bool(cond), "detail": detail}
        if not cond:
            self.failures.append(name)
        return bool(cond)

    def page(self, locale="en", theme="light", auth=True, width=1440, height=900):
        ctx = self.browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1)
        ctx.add_init_script("window.__OC_STUB__ = " + json.dumps({"locale": locale, "theme": theme, "auth": auth}) + ";")
        ctx.add_init_script(STUB)
        page = ctx.new_page()
        errs: list[str] = []
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        page.goto(UI, wait_until="load")
        if auth:
            page.wait_for_selector('[data-testid="workspace"]:not(.hidden)', timeout=8000)
        else:
            page.wait_for_function("document.querySelector('[data-testid=user-code]').textContent.includes('MOMK')", timeout=8000)
        page.wait_for_timeout(300)
        return ctx, page, errs

    def shot(self, page, name: str) -> dict:
        path = self.out / name
        page.screenshot(path=str(path))
        info = {
            "file": name,
            "dir": page.evaluate("document.documentElement.dir"),
            "theme": page.evaluate("document.documentElement.getAttribute('data-theme')"),
            "overflow_x": page.evaluate("document.documentElement.scrollWidth > innerWidth"),
            "width": page.evaluate("innerWidth"),
            "height": page.evaluate("innerHeight"),
        }
        self.facts["captures"].append(info)
        return info


def run(out: Path) -> int:
    out.mkdir(parents=True, exist_ok=True)
    chromium = find_chromium()
    if not chromium:
        print("no chromium found")
        return 2
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chromium, headless=True)
        r = Runner(browser, out)

        # -------- device code appears once (desktop side) --------
        ctx, page, errs = r.page(locale="en", theme="light", auth=False, width=1440, height=900)
        code_count = page.evaluate("""() => {
          const code = document.querySelector('[data-testid="user-code"]').textContent.trim();
          const text = document.body.innerText;
          return { code, count: (text.match(new RegExp(code, 'g')) || []).length };
        }""")
        page.click('[data-testid="copy-code"]')
        page.wait_for_timeout(200)
        after_copy = page.evaluate("""() => {
          const code = document.querySelector('[data-testid="user-code"]').textContent.trim();
          const text = document.body.innerText;
          return { count: (text.match(new RegExp(code, 'g')) || []).length, status: document.querySelector('[data-testid="auth-status"]').textContent };
        }""")
        r.check("device_code_appears_once_desktop", code_count["count"] == 1, code_count)
        r.check("device_code_once_after_copy_click", after_copy["count"] == 1, after_copy)
        r.check("auth_no_page_errors", not errs, errs)
        r.shot(page, "auth_code_once_en_light_1440.png")
        ctx.close()

        ctx, page, errs = r.page(locale="ar", theme="dark", auth=False, width=390, height=844)
        code_ar = page.evaluate("""() => {
          const code = document.querySelector('[data-testid="user-code"]').textContent.trim();
          return (document.body.innerText.match(new RegExp(code, 'g')) || []).length;
        }""")
        r.check("device_code_appears_once_desktop_ar_390", code_ar == 1, code_ar)
        r.shot(page, "auth_code_once_ar_dark_390.png")
        ctx.close()

        # -------- workspace names + icon stroke + config shots --------
        config_facts = []
        for locale, theme, w, h in [("en", "light", 1440, 900), ("ar", "light", 1440, 900), ("en", "dark", 1440, 900), ("ar", "dark", 1280, 800)]:
            ctx, page, errs = r.page(locale=locale, theme=theme, auth=True, width=w, height=h)
            labels = page.evaluate("""() => ({
              chat: document.querySelector('[data-testid="nav-assistant"]').innerText.trim(),
              code: document.querySelector('[data-testid="nav-code"]').innerText.trim(),
              title: document.querySelector('[data-testid="view-title"]').textContent.trim(),
              chat_title: document.querySelector('[data-testid="nav-assistant"]').title,
              code_title: document.querySelector('[data-testid="nav-code"]').title,
            })""")
            expected = {"en": ("Munjaz", "Developer"), "ar": ("\u0645\u064f\u0646\u062c\u0632", "\u0645\u0637\u0648\u0651\u0631")}[locale]
            ok_names = labels["chat"] == expected[0] and labels["code"] == expected[1] and labels["title"] == expected[0]
            r.check(f"workspace_names_{locale}_{theme}_{w}", ok_names, labels)
            r.check(f"no_overflow_{locale}_{theme}_{w}", not page.evaluate("document.documentElement.scrollWidth > innerWidth"))
            r.check(f"no_errors_{locale}_{theme}_{w}", not errs, errs)
            icons = page.evaluate("""() => [...document.querySelectorAll('svg.ic')].map((svg) => {
              const r = svg.getBoundingClientRect();
              const vb = svg.viewBox.baseVal.width || 24;
              const cs = getComputedStyle(svg);
              const attr = parseFloat(svg.getAttribute('stroke-width') || '0');
              const computed = parseFloat(cs.strokeWidth || '0');
              return { icon: svg.dataset.icon || '', w: r.width, h: r.height, vb, attr, computed, effective: computed * r.width / vb };
            })""")
            if locale == "en" and theme == "light":
                bad = [x for x in icons if abs(x["effective"] - 1.2) > 0.02 or x["wb" if False else "w"] != 16]
                r.check("icons_sanctioned_thin_1_2px", len(icons) > 8 and not bad, {"count": len(icons), "min": min(x["effective"] for x in icons), "max": max(x["effective"] for x in icons), "sample": icons[:4]})
                r.facts["metrics"]["icon_stroke"] = {"count": len(icons), "effective_px_min": round(min(x["effective"] for x in icons), 4), "effective_px_max": round(max(x["effective"] for x in icons), 4), "attr": icons[0]["attr"], "viewBox": icons[0]["vb"], "rendered": icons[0]["w"]}
            shot = r.shot(page, f"workspace_{locale}_{theme}_{w}.png")
            config_facts.append({"locale": locale, "theme": theme, "width": w, "height": h, "labels": labels, **shot})
            ctx.close()
        r.facts["metrics"]["configs"] = config_facts

        # -------- main functional page: approve + deny branches --------
        ctx, page, errs = r.page(locale="en", theme="light", auth=True, width=1440, height=900)
        page.click('[data-testid="nav-code"]')
        page.wait_for_selector('[data-testid="view-code"]:not(.hidden)')
        outside = "C:\\Users\\HP\\outside.txt"
        page.fill('[data-testid="composer-input"]', "read " + outside)
        page.press('[data-testid="composer-input"]', "Enter")
        page.wait_for_selector('[data-testid="turn-permission-card"][data-status="pending"]', timeout=8000)
        pending = page.locator('[data-testid="turn-permission-card"][data-status="pending"]')
        turn1 = page.locator('[data-testid="agent-turn"]').nth(0)
        pre = {
            "sidebar_pending_host": page.locator('[data-testid="pending-permissions"]').count(),
            "sidebar_cards": page.locator('[data-testid="tools-pane"] [data-testid="turn-permission-card"], [data-testid="tools-pane"] .perm-card').count(),
            "inline_in_turn": turn1.locator('[data-testid="turn-permission-card"]').count(),
            "target": pending.locator('[data-testid="permission-target"]').text_content().strip(),
            "secret_absent_before": "OUTSIDE-SECRET-LIVE-PROOF" not in page.inner_text("body"),
            "activity_open": turn1.locator('[data-testid="activity-group"]').get_attribute("data-open"),
            "activity_aria": turn1.locator('[data-testid="activity-trigger"]').get_attribute("aria-expanded"),
            "trigger_height": round(turn1.locator('[data-testid="activity-trigger"]').bounding_box()["height"], 2),
            "row_kind": turn1.locator('[data-testid="tool-row"]').first.get_attribute("data-kind"),
            "row_status": turn1.locator('[data-testid="tool-row"]').first.get_attribute("data-status"),
            "turn_inside_thread_code": page.locator('#thread-code [data-testid="agent-turn"]').count(),
        }
        r.check("sidebar_permission_surface_removed", pre["sidebar_pending_host"] == 0 and pre["sidebar_cards"] == 0, pre)
        r.check("inline_permission_inside_turn", pre["inline_in_turn"] == 1 and pre["turn_inside_thread_code"] == 1, pre)
        r.check("pending_target_exact", pre["target"] == outside, pre["target"])
        r.check("secret_not_read_before_approval", pre["secret_absent_before"])
        r.check("activity_open_while_pending", pre["activity_open"] == "true" and pre["activity_aria"] == "true" and pre["trigger_height"] == 28, pre)
        r.check("tool_row_pending_kind_read", pre["row_kind"] == "read" and pre["row_status"] == "pending", pre)
        r.facts["metrics"]["approve_pre"] = pre
        r.shot(page, "approve_pending_en_light_1440.png")

        # locale + theme switch keeps the inline ask localized and bound
        page.click('[data-testid="lang-toggle"]')
        page.click('[data-testid="theme-toggle"]')
        page.wait_for_timeout(250)
        ar_pending = {
            "reason": pending.locator(".perm-reason").text_content(),
            "target": pending.locator('[data-testid="permission-target"]').text_content().strip(),
            "card_count": page.locator('[data-testid="turn-permission-card"][data-status="pending"]').count(),
            "dir": page.evaluate("document.documentElement.dir"),
            "theme": page.evaluate("document.documentElement.getAttribute('data-theme')"),
        }
        r.check("pending_card_localized_on_runtime_switch", ar_pending["card_count"] == 1 and ar_pending["target"] == outside and ar_pending["dir"] == "rtl" and ar_pending["theme"] == "dark" and "\u0642\u0631\u0627\u0621\u0629" in ar_pending["reason"], ar_pending)
        r.shot(page, "approve_pending_ar_dark_1440.png")
        page.click('[data-testid="lang-toggle"]')
        page.click('[data-testid="theme-toggle"]')
        page.wait_for_timeout(200)

        # APPROVE branch
        pending.locator('[data-testid="permission-allow-once"]').click()
        page.wait_for_function("() => document.querySelector('[data-testid=\"turn-result-pre\"]') && document.querySelector('[data-testid=\"turn-result-pre\"]').textContent.includes('OUTSIDE-SECRET-LIVE-PROOF')", timeout=8000)
        approve_done = {
            "card_status": turn1.locator('[data-testid="turn-permission-card"]').get_attribute("data-status"),
            "result_badge": turn1.locator('[data-testid="permission-result"]').text_content(),
            "answer": turn1.locator('[data-testid="turn-answer"]').inner_text(),
            "row_status": turn1.locator('[data-testid="tool-row"]').first.get_attribute("data-status"),
            "activity_open": turn1.locator('[data-testid="activity-group"]').get_attribute("data-open"),
            "activity_title": turn1.locator('[data-testid="activity-title"]').text_content(),
            "transition_duration": page.evaluate("getComputedStyle(document.querySelector('[data-testid=activity-content]')).transitionDuration"),
            "transition_easing": page.evaluate("getComputedStyle(document.querySelector('[data-testid=activity-content]')).transitionTimingFunction"),
        }
        r.check("approve_agent_continues_with_real_result", "OUTSIDE-SECRET-LIVE-PROOF" in approve_done["answer"] and approve_done["card_status"] == "approved" and approve_done["result_badge"] == "Allowed once", approve_done)
        r.check("approve_tool_row_done_and_group_settles", approve_done["row_status"] == "done" and approve_done["activity_open"] == "false" and "Read files (1)" in approve_done["activity_title"], approve_done)
        r.check("activity_transition_measured", approve_done["transition_duration"] == "0.2s" and "0.32" in approve_done["transition_easing"], approve_done)
        # manual expand is preserved (settled group stays open after click)
        turn1.locator('[data-testid="activity-trigger"]').click()
        page.wait_for_timeout(250)
        expanded = {
            "aria": turn1.locator('[data-testid="activity-trigger"]').get_attribute("aria-expanded"),
            "open": turn1.locator('[data-testid="activity-group"]').get_attribute("data-open"),
            "content_height": turn1.locator('[data-testid="activity-content"]').bounding_box()["height"],
        }
        r.check("activity_manual_expand_works", expanded["aria"] == "true" and expanded["open"] == "true" and expanded["content_height"] > 8, expanded)
        r.shot(page, "approve_done_en_light_1440.png")

        # log is reachable in Tools -> Terminal
        page.click('[data-testid="seg-terminal"]')
        page.wait_for_timeout(150)
        log_text = page.inner_text('[data-testid="perm-log"]')
        log_rows = page.locator('[data-testid="perm-log-row"]').count()
        r.check("permission_log_reachable", "read_outside" in log_text and outside in log_text and log_rows >= 1, {"rows": log_rows})
        r.check("tools_pane_no_permission_cards", page.locator('[data-testid="tools-pane"] [data-testid="turn-permission-card"], [data-testid="tools-pane"] .perm-card').count() == 0)
        page.click('[data-testid="seg-files"]')

        # DENY branch: command denied -> agent checks workspace inside instead
        page.fill('[data-testid="composer-input"]', "run echo denied-proof-command")
        page.press('[data-testid="composer-input"]', "Enter")
        page.wait_for_selector('[data-testid="turn-permission-card"][data-status="pending"]', timeout=8000)
        pend2 = page.locator('[data-testid="turn-permission-card"][data-status="pending"]')
        turn2 = page.locator('[data-testid="agent-turn"]').nth(1)
        deny_pre = {
            "in_turn": turn2.locator('[data-testid="turn-permission-card"]').count(),
            "target": pend2.locator('[data-testid="permission-target"]').text_content().strip(),
            "option_session": pend2.locator('[data-testid="permission-allow-session"]').count(),
        }
        r.check("deny_pending_in_turn_exact_command", deny_pre["in_turn"] == 1 and deny_pre["target"] == "echo denied-proof-command" and deny_pre["option_session"] == 1, deny_pre)
        pend2.locator('[data-testid="permission-deny"]').click()
        page.wait_for_function("() => { const turns = document.querySelectorAll('[data-testid=\"agent-turn\"]'); const t = turns[1]; return t && t.querySelector('[data-testid=\"permission-result\"]') && t.innerText.includes('checked inside your workspace'); }", timeout=8000)
        deny_done = {
            "card_status": turn2.locator('[data-testid="turn-permission-card"]').get_attribute("data-status"),
            "result_badge": turn2.locator('[data-testid="permission-result"]').text_content(),
            "answer": turn2.locator('[data-testid="turn-answer"]').inner_text(),
            "rows": [{"kind": turn2.locator('[data-testid="tool-row"]').nth(i).get_attribute("data-kind"), "status": turn2.locator('[data-testid="tool-row"]').nth(i).get_attribute("data-status")} for i in range(turn2.locator('[data-testid="tool-row"]').count())],
            "activity_title": turn2.locator('[data-testid="activity-title"]').text_content(),
            "activity_open": turn2.locator('[data-testid="activity-group"]').get_attribute("data-open"),
            "command_not_run": "stub output for:" not in turn2.inner_text(),
        }
        r.check("deny_agent_finds_workspace_alternative", deny_done["card_status"] == "denied" and deny_done["result_badge"] == "Denied" and "checked inside your workspace" in deny_done["answer"] and "README.md" in deny_done["answer"] and "notes/" in deny_done["answer"], deny_done)
        r.check("deny_never_ran_denied_command", deny_done["command_not_run"] and deny_done["rows"] == [{"kind": "execute", "status": "denied"}, {"kind": "list", "status": "done"}], deny_done)
        r.check("deny_summary_excludes_denied_row", "Checked workspace" in deny_done["activity_title"] and "Ran commands" not in deny_done["activity_title"], deny_done)
        r.shot(page, "deny_done_en_light_1440.png")
        page.click('[data-testid="seg-terminal"]')
        page.wait_for_timeout(150)
        log_after_deny = page.inner_text('[data-testid="perm-log"]')
        r.check("deny_logged_reachable", "denied" in log_after_deny and "echo denied-proof-command" in log_after_deny)
        page.click('[data-testid="seg-files"]')

        # -------- composer slash: skills & tools surfaced + invoked --------
        page.click('[data-testid="composer-slash-btn"]')
        page.wait_for_selector('[data-testid="slash-popover"]:not(.hidden)', timeout=8000)
        page.wait_for_selector('[data-testid="slash-item-git"]', timeout=8000)
        slash_pre = {
            "skill_group": page.locator('[data-testid="slash-group-skill"]').count(),
            "tool_group": page.locator('[data-testid="slash-group-tool"]').count(),
            "skills": page.locator('[data-testid="slash-item-code-build"]').count(),
            "tools": page.locator('[data-testid="slash-item-git"]').count(),
            "skill_row_h": round(page.locator('[data-testid="slash-item-code-build"]').bounding_box()["height"], 2),
        }
        r.check("slash_popover_surfaces_skills_and_tools", slash_pre["skill_group"] == 1 and slash_pre["tool_group"] == 1 and slash_pre["skills"] == 1 and slash_pre["tools"] == 1 and slash_pre["skill_row_h"] == 28, slash_pre)
        r.shot(page, "slash_popover_en_light_1440.png")
        page.fill('[data-testid="composer-input"]', "/git")
        page.wait_for_timeout(150)
        page.press('[data-testid="composer-input"]', "Enter")
        page.wait_for_selector('[data-testid="composer-chip-tool-git"]', timeout=4000)
        chip = {
            "chip_visible": page.locator('[data-testid="composer-chip-tool-git"]').is_visible(),
            "popover_hidden": "hidden" in (page.get_attribute('[data-testid="slash-popover"]', "class") or ""),
            "input_cleared": page.input_value('[data-testid="composer-input"]') == "",
        }
        r.check("slash_keyboard_select_adds_directive_chip", chip["chip_visible"] and chip["popover_hidden"] and chip["input_cleared"], chip)
        page.click('[data-testid="send-btn"]')
        page.wait_for_selector('[data-testid="turn-permission-card"][data-status="pending"]', timeout=8000)
        turn3 = page.locator('[data-testid="agent-turn"]').nth(2)
        tool_pending = {
            "card_in_turn": turn3.locator('[data-testid="turn-permission-card"]').count(),
            "target": turn3.locator('[data-testid="permission-target"]').text_content().strip(),
            "reason": turn3.locator(".perm-reason").text_content(),
            "no_session_remember": turn3.locator('[data-testid="permission-allow-session"]').count(),
            "row_kind": turn3.locator('[data-testid="tool-row"]').first.get_attribute("data-kind"),
        }
        r.check("tool_invocation_asks_install_permission_in_turn", tool_pending["card_in_turn"] == 1 and tool_pending["target"] == "winget install Git.Git" and tool_pending["no_session_remember"] == 0 and tool_pending["row_kind"] == "install", tool_pending)
        turn3.locator('[data-testid="permission-deny"]').click()
        page.wait_for_function("() => { const turns = document.querySelectorAll('[data-testid=\"agent-turn\"]'); const t = turns[2]; return t && t.querySelector('[data-testid=\"permission-result\"]') && t.innerText.includes('checked inside your workspace'); }", timeout=8000)
        tool_deny = {
            "result": turn3.locator('[data-testid="permission-result"]').text_content(),
            "answer": turn3.locator('[data-testid="turn-answer"]').inner_text(),
            "install_not_run": "install command finished" not in turn3.inner_text(),
        }
        r.check("tool_deny_nothing_installed", tool_deny["result"] == "Denied" and tool_deny["install_not_run"] and "nothing was installed" in tool_deny["answer"] and "checked inside your workspace" in tool_deny["answer"], tool_deny)
        r.shot(page, "tool_deny_en_light_1440.png")

        # skill directive chip
        page.fill('[data-testid="composer-input"]', "/code-build")
        page.wait_for_timeout(150)
        page.press('[data-testid="composer-input"]', "Enter")
        page.wait_for_selector('[data-testid="composer-chip-skill-code-build"]', timeout=4000)
        page.click('[data-testid="send-btn"]')
        page.wait_for_function("() => { const turns = document.querySelectorAll('[data-testid=\"agent-turn\"]'); const t = turns[3]; return t && t.innerText.includes('Skill directive'); }", timeout=8000)
        turn4 = page.locator('[data-testid="agent-turn"]').nth(3)
        skill_fact = {
            "answer": turn4.locator('[data-testid="turn-answer"]').inner_text(),
            "row_kind": turn4.locator('[data-testid="tool-row"]').first.get_attribute("data-kind"),
            "row_status": turn4.locator('[data-testid="tool-row"]').first.get_attribute("data-status"),
            "activity_title": turn4.locator('[data-testid="activity-title"]').text_content(),
        }
        r.check("skill_chip_invoked_on_turn", "Skill directive" in skill_fact["answer"] and "Code build" in skill_fact["answer"] and skill_fact["row_kind"] == "skill" and skill_fact["row_status"] == "done", skill_fact)
        r.shot(page, "skill_directive_en_light_1440.png")

        # -------- preview structure + palette file search ----------
        page.click('[data-testid="seg-files"]')
        page.wait_for_selector('[data-testid="file-row"][data-path="README.md"]')
        page.click('[data-testid="file-row"][data-path="README.md"]')
        page.wait_for_selector('[data-testid="preview-code"]')
        preview_pre = page.evaluate("""() => {
          const tabs = document.querySelector('[data-testid="preview-tabs"]');
          const tab = document.querySelector('[data-testid="preview-tab"]');
          const close = tab.querySelector('[data-testid="preview-tab-close"]');
          const body = document.querySelector('[data-testid="preview-body"]');
          const meta = document.querySelector('[data-testid="preview-meta"]').innerText;
          const code = document.querySelector('[data-testid="preview-code"]');
          return {
            tabsH: tabs.getBoundingClientRect().height,
            tabH: tab.getBoundingClientRect().height,
            closeW: close.getBoundingClientRect().width,
            closeH: close.getBoundingClientRect().height,
            kind: tab.querySelector('[data-testid="preview-tab-kind"]').textContent,
            meta,
            wrap: code.classList.contains('wrap'),
            scrollable: body.scrollHeight > body.clientHeight,
            activeSeg: document.querySelector('[data-testid="seg-preview"]').classList.contains('active'),
          };
        }""")
        r.check("preview_tabs_measured_and_rich", preview_pre["tabsH"] == 32 and preview_pre["tabH"] == 28 and preview_pre["closeW"] == 20 and preview_pre["closeH"] == 20 and preview_pre["kind"] == "MD" and "5888 bytes" in preview_pre["meta"] and "72 lines" in preview_pre["meta"] and preview_pre["wrap"] and preview_pre["activeSeg"], preview_pre)
        page.click('[data-testid="preview-wrap"]')
        wrap_off = page.evaluate("!document.querySelector('[data-testid=\"preview-code\"]').classList.contains('wrap')")
        page.click('[data-testid="preview-wrap"]')
        page.evaluate("() => { const b = document.querySelector('[data-testid=\"preview-body\"]'); b.scrollTop = 260; b.dispatchEvent(new Event('scroll')); }")
        page.wait_for_timeout(150)
        page.click('[data-testid="seg-files"]')
        page.click('[data-testid="file-row"][data-path="notes"]')
        page.wait_for_selector('[data-testid="file-row"][data-path="notes/hello.md"]')
        page.click('[data-testid="file-row"][data-path="notes/hello.md"]')
        page.wait_for_function("() => document.querySelectorAll('[data-testid=\"preview-tab\"]').length === 2", timeout=5000)
        page.click('[data-testid="seg-preview"]')
        page.click('[data-testid="preview-tab"][data-path="README.md"]')
        page.wait_for_timeout(250)
        preview_after = page.evaluate("""() => ({
          tabCount: document.querySelectorAll('[data-testid="preview-tab"]').length,
          scrollTop: Math.round(document.querySelector('[data-testid="preview-body"]').scrollTop),
          activePath: document.querySelector('[data-testid="preview-path"]').textContent,
        })""")
        r.check("preview_wrap_toggle_and_scroll_restore", wrap_off and preview_after["tabCount"] == 2 and preview_after["scrollTop"] >= 240 and preview_after["activePath"] == "README.md", {"wrap_off": wrap_off, **preview_after})
        r.shot(page, "preview_tabs_en_light_1440.png")

        page.keyboard.press("Control+K")
        page.wait_for_selector('[data-testid="palette-overlay"]:not(.hidden)')
        page.fill('[data-testid="palette-input"]', "hello")
        page.wait_for_timeout(150)
        palette_files = page.locator('[data-testid="palette-file"]').count()
        palette_text = page.inner_text('[data-testid="palette-list"]')
        page.press('[data-testid="palette-input"]', "Enter")
        page.wait_for_timeout(250)
        palette_after = {
            "files": palette_files,
            "text": palette_text,
            "closed": "hidden" in (page.get_attribute('[data-testid="palette-overlay"]', "class") or ""),
            "path": page.text_content('[data-testid="preview-path"]'),
        }
        r.check("palette_searches_files_and_opens_preview", palette_files >= 1 and "hello.md" in palette_text and palette_after["closed"] and palette_after["path"] == "notes/hello.md", palette_after)

        # composer geometry (new compact bar)
        geo = page.evaluate("""() => {
          const c = document.querySelector('[data-testid="composer"]').getBoundingClientRect();
          const bar = document.querySelector('.composer-bar').getBoundingClientRect();
          return { composerH: Math.round(c.height), barH: Math.round(bar.height), overflow: document.documentElement.scrollWidth > innerWidth };
        }""")
        r.facts["metrics"]["composer"] = geo
        r.check("composer_compact_no_overflow", geo["composerH"] <= 120 and geo["barH"] == 28 and not geo["overflow"], geo)
        raw_text = page.inner_text("body")
        raw_leaks = [k for k in ["slash_tool_install", "activity_done", "perm_reason_generic", "turn_denied_install", "turn_denied_read", "undefined", "[object Object]"] if k in raw_text]
        r.check("no_raw_i18n_keys_or_undefined_in_ui", not raw_leaks, raw_leaks)
        r.check("main_no_page_errors", not errs, errs)
        ctx.close()
        browser.close()

    r.facts["failures"] = r.failures
    r.facts["all_pass"] = len(r.failures) == 0
    (out / "facts.json").write_text(json.dumps(r.facts, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"checks={len(r.facts['checks'])} failures={len(r.failures)}")
    for f in r.failures:
        print("FAILED:", f, json.dumps(r.facts["checks"][f], ensure_ascii=False)[:400])
    print("facts:", out / "facts.json")
    return 0 if not r.failures else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    raise SystemExit(run(Path(args.out)))
