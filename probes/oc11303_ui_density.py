#!/usr/bin/env python3
"""OC 1.1.303 P1 - same desktop shell UI, bridge-stubbed, at 1440x900 & 1280x800.

Captures both themes and both directions and measures the density contract from
the REAL ui/index.html + ui/app.js. Labelled bridge_stub; the OS proof uses the
real Tauri window and bridge.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
UI = (ROOT / "ui" / "index.html").as_uri()

STUB = r"""
(() => {
  const mode = window.__OC_STUB__ || {};
  const pending = { flag: false };
  const root = mode.root === undefined ? 'C:\\Users\\HP\\Momkin\\my-project\\momkin-workspace' : mode.root;
  const snapshot = () => ({
    mode: 'project',
    pending: pending.flag ? [{
      id: 'perm-1', key: 'outside_read:C:\\Users\\HP\\outside.txt', kind: 'read_outside',
      target: 'C:\\Users\\HP\\outside.txt',
      reason: 'Read the file at C:\\Users\\HP\\outside.txt because it is outside your project folder.',
      source: null, risk_class: null, mode: 'project', rememberable: true, requested_at: '0'
    }] : [],
    session_grants: [], approved_once: [],
    log: pending.flag ? [{ at: '0', mode: 'project', kind: 'read_outside', target: 'C:\\Users\\HP\\outside.txt', outcome: 'waiting_for_permission', detail: 'outside the project folder' }] : []
  });
  const entries = {
    '': [
      { name: 'projects', path: 'projects', is_dir: true, size: 0 },
      { name: 'assets', path: 'assets', is_dir: true, size: 0 },
      { name: 'exports', path: 'exports', is_dir: true, size: 0 },
      { name: 'notes', path: 'notes', is_dir: true, size: 0 },
      { name: 'README.md', path: 'README.md', is_dir: false, size: 412 },
    ],
    'notes': [{ name: 'hello.md', path: 'notes/hello.md', is_dir: false, size: 86 }],
  };
  const invoke = async (cmd, args) => {
    if (cmd === 'auth_session') return mode.auth ? {
      id: 'u-demo', email: 'reader@momkin.ly', full_name: 'Momkin Reader', tier: 'pro', is_admin: false, is_verified: true
    } : null;
    if (cmd === 'auth_device_start') return {
      user_code: 'MOMK-2345', verification_uri: 'https://momkin.ly/device',
      verification_uri_complete: 'https://momkin.ly/device?code=MOMK-2345', expires_in: 600, interval: 5
    };
    if (cmd === 'auth_device_poll') return { status: 'pending', expires_in: 590 };
    if (cmd === 'open_external_url') return true;
    if (cmd === 'auth_sign_out') return true;
    if (cmd === 'workspace_status') return { root, initialized: Boolean(root), entries: [], missing: [] };
    if (cmd === 'workspace_list') return entries[(args && args.rel) || ''] || [];
    if (cmd === 'workspace_preview') return {
      kind: 'text', ext: 'md', bytes: 86, mime: 'text/plain',
      content: '# Hello from Momkin desktop\n\nLine two inside the project folder.\nLine three is Arabic: مرحباً\nLine four closes the preview proof.',
      data_url: null
    };
    if (cmd === 'workspace_write') return (args && args.rel) || 'notes/hello.md';
    if (cmd === 'workspace_set') return { root, initialized: true, entries: [], missing: [] };
    if (cmd === 'workspace_choose') return true;
    if (cmd === 'permission_state') return snapshot();
    if (cmd === 'mode_get') return 'project';
    if (cmd === 'mode_set') return snapshot();
    if (cmd === 'workspace_read_external') { pending.flag = true; return {
      status: 'pending',
      permission: { id: 'perm-1', key: 'outside_read:C:\\Users\\HP\\outside.txt', kind: 'read_outside',
        target: 'C:\\Users\\HP\\outside.txt',
        reason: 'Read the file at C:\\Users\\HP\\outside.txt because it is outside your project folder.',
        source: null, risk_class: null, mode: 'project', rememberable: true, requested_at: '0' },
      message: 'Waiting for your explicit permission.'
    }; }
    if (cmd === 'permission_respond') { pending.flag = false; return snapshot(); }
    if (cmd === 'catalogue_list') return { version: '1.1.303', note: 'stub', tools: [], skills: [] };
    if (cmd === 'run_command') return { status: 'pending' };
    return null;
  };
  window.__TAURI__ = {
    core: { invoke },
    event: { listen: async () => () => {} },
  };
  try {
    localStorage.setItem('momkin_desktop_locale', mode.locale || 'en');
    localStorage.setItem('momkin_desktop_theme', mode.theme || 'light');
    localStorage.setItem('momkin_desktop_tools_width', '360');
  } catch (_) {}
})();
"""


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


def shoot(browser, out, name, width, height, locale, theme, auth, steps=None):
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1)
    ctx.add_init_script(
        "window.__OC_STUB__ = " + json.dumps({"locale": locale, "theme": theme, "auth": auth}) + ";"
    )
    ctx.add_init_script(STUB)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(UI, wait_until="load")
    page.wait_for_timeout(450)
    if auth:
        page.wait_for_selector('[data-testid="workspace"]:not(.hidden)', timeout=8000)
        if steps:
            steps(page)
            page.wait_for_timeout(350)
    else:
        page.wait_for_function("document.querySelector('[data-testid=user-code]').textContent.includes('MOMK')", timeout=8000)
    path = out / f"{name}.png"
    page.screenshot(path=str(path))
    facts = {"file": path.name, "locale": locale, "theme": theme, "width": width, "height": height,
             "errors": errors,
             "dir": page.evaluate("document.documentElement.dir"),
             "data_theme": page.evaluate("document.documentElement.getAttribute('data-theme')"),
             "overflow_x": page.evaluate("document.documentElement.scrollWidth > innerWidth")}
    ctx.close()
    return facts


def measure(browser, out, width, height, locale, theme):
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1)
    ctx.add_init_script("window.__OC_STUB__ = " + json.dumps({"locale": locale, "theme": theme, "auth": True}) + ";")
    ctx.add_init_script(STUB)
    page = ctx.new_page()
    page.goto(UI, wait_until="load")
    page.wait_for_selector('[data-testid="workspace"]:not(.hidden)', timeout=8000)
    page.wait_for_timeout(300)
    m = page.evaluate("""() => {
      const css = (sel) => getComputedStyle(document.querySelector(sel));
      const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
      const navRows = [...document.querySelectorAll('.nav-row')].map(x => x.dataset.nav);
      const segBtns = [...document.querySelectorAll('.seg-btn')].map(x => x.dataset.seg);
      const iconSizes = [...document.querySelectorAll('svg.ic')].slice(0, 10).map(x => Math.round(x.getBoundingClientRect().width));
      const toolsPanes = document.querySelectorAll('[data-testid="tools-pane"]').length;
      const active = document.activeElement;
      return {
        viewport: { w: innerWidth, h: innerHeight },
        sidebar: rect('[data-testid="sidebar"]'),
        sidebarWidthCss: css('[data-testid="sidebar"]').width,
        navRow: rect('[data-testid="nav-assistant"]'),
        navRows,
        navToolsEntries: navRows.filter(x => x === 'tools').length,
        toolsPanes,
        toolsPane: rect('[data-testid="tools-pane"]'),
        segBtn: rect('[data-testid="seg-files"]'),
        segmentCount: segBtns.length,
        segBtns,
        composer: rect('[data-testid="composer"]'),
        composerMinHeight: css('[data-testid="composer"]').minHeight,
        baseFont: css('body').fontSize,
        navFont: css('[data-testid="nav-assistant"]').fontSize,
        headingFont: css('.empty-state h1').fontSize,
        eyebrowFont: css('.empty-eyebrow').fontSize,
        smallBtn: rect('[data-testid="refresh-files"]'),
        primaryBtn: rect('[data-testid="choose-folder"]'),
        input: rect('[data-testid="folder-path-input"]'),
        iconSizes,
        radius: { card: css('.composer').borderRadius, btn: css('.btn.small').borderRadius },
        overflowX: document.documentElement.scrollWidth > innerWidth,
        theme: document.documentElement.getAttribute('data-theme'),
        dir: document.documentElement.dir
      };
    }""")
    # collapsed sidebar + resized tools pane rounds
    page.click('[data-testid="collapse-sidebar"]')
    page.wait_for_timeout(220)
    collapsed = page.evaluate("""() => { const r = document.querySelector('[data-testid=sidebar]').getBoundingClientRect(); return Math.round(r.width); }""")
    page.click('[data-testid="collapse-sidebar"]')
    page.wait_for_timeout(220)
    box = page.locator('[data-testid="tools-resizer"]').bounding_box()
    mx, my = box["x"] + box["width"] / 2, box["y"] + 100
    delta = -80 if locale == "ar" else 80
    page.mouse.move(mx, my)
    page.mouse.down()
    page.mouse.move(mx + delta, my, steps=4)
    page.mouse.up()
    page.wait_for_timeout(150)
    resized = page.evaluate("""() => Math.round(document.querySelector('[data-testid=tools-pane]').getBoundingClientRect().width)""")
    m["collapsedSidebarWidth"] = collapsed
    m["resizedToolsWidth"] = resized
    ctx.close()
    return m


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT.parent / "agents_reports" / "shots" / "1.1.303" / "p1" / "dom"))
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    facts = {"labelled": "bridge_stub (same ui/index.html + ui/app.js, stubbed Tauri invoke)", "captures": [], "measures": {}}
    exe = find_chromium()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=exe) if exe else pw.chromium.launch(headless=True)
        # Auth screens: both directions + themes
        for loc, theme in (("ar", "light"), ("en", "dark"), ("en", "light"), ("ar", "dark")):
            facts["captures"].append(shoot(browser, out, f"auth_{loc}_{theme}_1440", 1440, 900, loc, theme, False))
        # Assistant both themes/directions at 1440
        for loc, theme in (("ar", "light"), ("en", "dark"), ("en", "light"), ("ar", "dark")):
            facts["captures"].append(shoot(browser, out, f"assistant_{loc}_{theme}_1440", 1440, 900, loc, theme, True))
        # Code folder question in context
        for loc, theme in (("ar", "light"), ("en", "dark")):
            facts["captures"].append(shoot(
                browser, out, f"code_folder_{loc}_{theme}_1440", 1440, 900, loc, theme, True,
                lambda p: p.click('[data-testid="nav-code"]'),
            ))
        # Preview code lines + wrap/reload controls
        def to_preview(p):
            p.click('[data-testid="toggle-tools"]') if not p.is_visible('[data-testid="panel-files"]') else None
            p.click('[data-testid="file-row"][data-path="notes"]')
            p.wait_for_timeout(200)
            p.click('[data-testid="file-row"][data-path="notes/hello.md"]')
            p.wait_for_selector('[data-testid="preview-code"]', timeout=5000)
        for loc, theme in (("en", "light"), ("ar", "dark")):
            facts["captures"].append(shoot(
                browser, out, f"preview_{loc}_{theme}_1440", 1440, 900, loc, theme, True, to_preview,
            ))
        # Terminal pending outside permission refusal
        def to_pending(p):
            p.click('[data-testid="seg-terminal"]')
            p.fill('[data-testid="outside-path"]', r"C:\Users\HP\outside.txt")
            p.click('[data-testid="try-read-outside"]')
            p.wait_for_selector('[data-testid="permission-target"]', timeout=5000)
        for loc, theme in (("en", "dark"), ("ar", "light")):
            facts["captures"].append(shoot(
                browser, out, f"terminal_pending_{loc}_{theme}_1440", 1440, 900, loc, theme, True, to_pending,
            ))
        # 1280x800 density rounds
        for loc, theme in (("en", "light"), ("ar", "dark")):
            facts["captures"].append(shoot(browser, out, f"assistant_{loc}_{theme}_1280", 1280, 800, loc, theme, True))
        for w, h, loc, theme in ((1440, 900, "en", "light"), (1280, 800, "en", "light"), (1440, 900, "ar", "dark"), (1280, 800, "ar", "dark")):
            facts["measures"][f"{w}x{h}_{loc}_{theme}"] = measure(browser, out, w, h, loc, theme)
        browser.close()
    (out / "dom_facts.json").write_text(json.dumps(facts, ensure_ascii=False, indent=2), encoding="utf-8")
    bad = [c for c in facts["captures"] if c["errors"] or c["overflow_x"]]
    print(json.dumps({"captures": len(facts["captures"]), "bad": len(bad),
                      "measures": {k: {kk: v[kk] for kk in ("sidebar", "navRow", "toolsPane", "composer", "composerMinHeight", "baseFont", "segBtn", "collapsedSidebarWidth", "resizedToolsWidth", "overflowX")} for k, v in facts["measures"].items()}},
                     ensure_ascii=False, indent=2))
    return 0 if not bad else 1


if __name__ == "__main__":
    raise SystemExit(main())
