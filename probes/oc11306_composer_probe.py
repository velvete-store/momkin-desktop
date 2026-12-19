#!/usr/bin/env python3
"""OC_11306 P3 / OC_11307 P0.2 - desktop composer one-chip grammar proof.

Captures the REAL ui/index.html + ui/app.js at 1440 and 1024, ar/en, light/dark:
  - ONE mode chip above the input opening ONE menu with Mode + honest scope;
  - no fake Engine/Effort controls: the desktop cannot run model turns, so the
    menu says so plainly and offers the real door to the Momkin web app;
  - separate Swarm control beside it (honest: local actions only);
  - below: + (menu holds skills/folder) · input · mic · send;
  - input grows from 1 line to at most 6 lines;
  - measured desktop density (chip 28, bar 28, actions 28x28, composer ~56);
  - submit audit: a chat submit sends ZERO fetch/invoke calls and no tier/effort
    field - what the desktop actually sends is a local scope note.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from oc11304_ui_probe import STUB, UI, find_chromium  # noqa: E402

AUDIT_WRAP = r"""
(() => {
  window.__CALLS__ = { fetch: [], invoke: [] };
  const origFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = async (...args) => {
    window.__CALLS__.fetch.push(String(args[0]));
    if (origFetch) return origFetch(...args);
    throw new Error('fetch blocked in stub');
  };
  const core = window.__TAURI__ && window.__TAURI__.core;
  if (!core) return;
  const orig = core.invoke;
  core.invoke = async (cmd, args) => {
    window.__CALLS__.invoke.push({ cmd, args: args || {} });
    if (cmd === 'mode_set') {
      const snap = await orig('permission_state', {});
      snap.mode = (args && args.mode) || 'project';
      return snap;
    }
    return orig(cmd, args || {});
  };
})();
"""

LOCALES = {"ar": "ar", "en": "en"}
THEMES = ["light", "dark"]
WIDTHS = [(1440, 900), (1024, 800)]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    chromium = find_chromium()
    if not chromium:
        print("no chromium found")
        return 2
    facts: dict = {"checks": {}, "captures": [], "failures": [], "errors": [], "metrics": {}}

    def check(name: str, cond: bool, detail=None) -> None:
        facts["checks"][name] = {"pass": bool(cond), "detail": detail}
        if not cond:
            facts["failures"].append(name)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chromium, headless=True)
        for loc in ("en", "ar"):
            for theme in THEMES:
                for width, height in WIDTHS:
                    tag = f"{loc}_{theme}_{width}"
                    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1)
                    ctx.add_init_script("window.__OC_STUB__ = " + json.dumps({"locale": loc, "theme": theme, "auth": True}) + ";")
                    ctx.add_init_script(STUB)
                    ctx.add_init_script(AUDIT_WRAP)
                    page = ctx.new_page()
                    errs: list[str] = []
                    page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
                    page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
                    page.goto(UI, wait_until="load")
                    page.wait_for_selector('[data-testid="workspace"]:not(.hidden)', timeout=8000)
                    page.wait_for_timeout(400)

                    def snap(name: str) -> None:
                        path = out / f"{name}_{tag}.png"
                        page.screenshot(path=str(path))
                        facts["captures"].append({
                            "file": path.name,
                            "dir": page.evaluate("document.documentElement.dir"),
                            "theme": page.evaluate("document.documentElement.getAttribute('data-theme')"),
                            "width": width,
                            "overflow_x": page.evaluate("document.documentElement.scrollWidth > innerWidth"),
                        })

                    # ---- rest state ----
                    geo = page.evaluate("""() => {
                      const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), bottom: Math.round(b.bottom) }; };
                      const chip = document.querySelector('[data-testid="composer-mode-chip"]');
                      return {
                        theme: document.documentElement.getAttribute('data-theme'),
                        dir: document.documentElement.dir,
                        chip: r('[data-testid="composer-mode-chip"]'),
                        row: r('[data-testid="composer-mode-row"]'),
                        composer: r('[data-testid="composer"]'),
                        bar: r('[data-testid="composer"] .composer-bar'),
                        plus: r('[data-testid="composer-plus"]'),
                        input: r('[data-testid="composer-input"]'),
                        mic: r('[data-testid="composer-mic"]'),
                        send: r('[data-testid="send-btn"]'),
                        swarm: r('[data-testid="composer-swarm-toggle"]'),
                        chipLabel: (document.getElementById('composer-mode-chip-label') || {}).textContent || '',
                        chipIcon: (document.getElementById('composer-mode-chip-icon') || {}).dataset.icon || '',
                        swarmDisabled: !!(document.getElementById('composer-swarm-btn') || {}).disabled,
                        swarmTitle: (document.getElementById('composer-swarm-btn') || {}).title || '',
                        slashHidden: !!document.querySelector('[data-testid="composer-slash-btn"]').closest('.hidden'),
                        folderHidden: !!document.querySelector('[data-testid="folder-chip"]').closest('.hidden'),
                        ariaExpanded: chip.getAttribute('aria-expanded'),
                        maxLines: document.querySelector('[data-testid="composer-input"]').dataset.maxLines,
                        chipEffort: chip.dataset.effort || '',
                        chipModelTurns: chip.dataset.modelTurns || '',
                      };
                    }""")
                    facts["metrics"][f"rest_{tag}"] = geo
                    check(f"rest_theme_dir_{tag}", geo["theme"] == theme and geo["dir"] == ("rtl" if loc == "ar" else "ltr"), geo)
                    check(f"rest_no_overflow_{tag}", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                    check(f"chip_above_card_{tag}", geo["chip"] and geo["composer"] and geo["chip"]["bottom"] <= geo["composer"]["y"] + 1, {"chip": geo["chip"], "composer": geo["composer"]})
                    check(f"chip_label_two_segments_{tag}", geo["chipLabel"].count("·") == 1, geo["chipLabel"])
                    check(f"chip_no_fake_effort_{tag}", geo["chipEffort"] == "" and geo["chipModelTurns"] == "web_only", {"effort": geo["chipEffort"], "modelTurns": geo["chipModelTurns"]})
                    check(f"chip_icon_shield_{tag}", geo["chipIcon"] == "IconShield", geo["chipIcon"])
                    check(f"swarm_separate_honest_{tag}", geo["swarm"] is not None and geo["swarm"]["x"] != geo["chip"]["x"] and geo["swarmDisabled"] and bool(geo["swarmTitle"]), {"swarm": geo["swarm"], "title": geo["swarmTitle"]})
                    check(f"bar_order_plus_input_mic_send_{tag}",
                          geo["plus"] and geo["input"] and geo["mic"] and geo["send"] and (
                              geo["plus"]["x"] < geo["input"]["x"] < geo["mic"]["x"] < geo["send"]["x"] if loc == "en"
                              else geo["plus"]["x"] > geo["input"]["x"] > geo["mic"]["x"] > geo["send"]["x"]
                          ), {"plus": geo["plus"], "input": geo["input"], "mic": geo["mic"], "send": geo["send"]})
                    check(f"bar_only_four_controls_{tag}", geo["slashHidden"] and geo["folderHidden"], {"slashHidden": geo["slashHidden"], "folderHidden": geo["folderHidden"]})
                    check(f"density_28_{tag}",
                          geo["chip"]["h"] == 28 and geo["swarm"]["h"] == 28 and geo["bar"]["h"] == 28
                          and geo["plus"]["w"] == 28 and geo["plus"]["h"] == 28
                          and geo["mic"]["w"] == 28 and geo["mic"]["h"] == 28
                          and geo["send"]["w"] == 28 and geo["send"]["h"] == 28,
                          {"chip": geo["chip"]["h"], "swarm": geo["swarm"]["h"], "bar": geo["bar"]["h"], "plus": geo["plus"], "mic": geo["mic"], "send": geo["send"]})
                    check(f"composer_near_56_{tag}", 56 <= geo["composer"]["h"] <= 84, geo["composer"]["h"])
                    snap("desktop_composer_rest")

                    # ---- input grows 1 -> 6 lines then clamps ----
                    grow = page.evaluate("""() => {
                      const ta = document.querySelector('[data-testid="composer-input"]');
                      const h0 = ta.getBoundingClientRect().height;
                      ta.value = 'line one\\nline two'; ta.dispatchEvent(new Event('input', { bubbles: true }));
                      const h2 = ta.getBoundingClientRect().height;
                      ta.value = Array.from({length: 9}, (_, i) => 'line ' + (i + 1)).join('\\n');
                      ta.dispatchEvent(new Event('input', { bubbles: true }));
                      const h9 = ta.getBoundingClientRect().height;
                      const cs = getComputedStyle(ta);
                      const lh = parseFloat(cs.lineHeight) || 20;
                      const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
                      const scrollable = ta.scrollHeight > ta.clientHeight + 1;
                      ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true }));
                      return { h0, h2, h9, maxLines: Number(ta.dataset.maxLines), sixLineCeiling: Math.round(lh * 6 + pad), scrollable };
                    }""")
                    facts["metrics"][f"grow_{tag}"] = grow
                    check(f"input_grows_one_to_six_{tag}",
                          grow["maxLines"] == 6 and grow["h2"] > grow["h0"] and grow["h9"] > grow["h2"] and grow["h9"] <= grow["sixLineCeiling"] + 1,
                          grow)
                    check(f"input_clamped_at_six_{tag}", abs(grow["h9"] - grow["sixLineCeiling"]) <= 1.5 and grow["scrollable"], grow)

                    # ---- one chip -> one menu with mode / engine / effort ----
                    page.click('[data-testid="composer-mode-chip"]')
                    page.wait_for_selector('[data-testid="composer-mode-menu"]:not(.hidden)', timeout=4000)
                    menu = page.evaluate("""() => {
                      const m = document.querySelector('[data-testid="composer-mode-menu"]');
                      const vis = (sel) => { const el = document.querySelector(sel); return !!(el && el.getBoundingClientRect().height > 0); };
                      const ow = m.querySelector('[data-testid="open-web-models"]');
                      const rect = m.getBoundingClientRect();
                      return {
                        open: !m.classList.contains('hidden'),
                        sections: Array.from(m.querySelectorAll('.mode-menu-section')).map((s) => s.dataset.testid),
                        modeChoices: Array.from(m.querySelectorAll('[data-testid="composer-menu-group-mode"] .mode-choice')).map((b) => ({ id: b.dataset.testid, checked: b.getAttribute('aria-checked'), text: b.textContent.trim() })),
                        legacyControls: m.querySelectorAll('[data-testid="engine-local"], [data-testid="effort-auto"]').length,
                        disabledRadios: m.querySelectorAll('[role="radio"][aria-disabled="true"]').length,
                        modelNote: (m.querySelector('[data-testid="model-scope-note"]') || {}).textContent || '',
                        openWebText: ow ? (ow.textContent || '') : '',
                        openWebHeight: ow ? Math.round(ow.getBoundingClientRect().height) : 0,
                        dialogCount: Array.from(document.querySelectorAll('[role="dialog"]')).filter((d) => !d.classList.contains('hidden') && d.getBoundingClientRect().height > 0).length,
                        chipExpanded: document.querySelector('[data-testid="composer-mode-chip"]').getAttribute('aria-expanded'),
                        insideViewport: rect.x >= 0 && rect.right <= innerWidth + 1 && rect.y >= 0,
                        rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
                      };
                    }""")
                    facts["metrics"][f"menu_{tag}"] = menu
                    check(f"one_menu_opens_{tag}", menu["open"] and menu["dialogCount"] == 1 and menu["chipExpanded"] == "true", menu)
                    check(f"menu_mode_and_model_sections_{tag}", menu["sections"] == ["composer-menu-section-mode", "composer-menu-section-model"], menu["sections"])
                    check(f"menu_no_dead_controls_{tag}", menu["legacyControls"] == 0 and menu["disabledRadios"] == 0, {"legacy": menu["legacyControls"], "disabledRadios": menu["disabledRadios"]})
                    note_ok = ("web app" in menu["modelNote"].lower()) if loc == "en" else ("الويب" in menu["modelNote"])
                    check(f"menu_says_plainly_no_model_turns_{tag}", note_ok and len(menu["modelNote"]) > 40 and bool(menu["openWebText"].strip()) and menu["openWebHeight"] >= 28, {"note": menu["modelNote"], "openWeb": menu["openWebText"], "h": menu["openWebHeight"]})
                    check(f"menu_inside_viewport_{tag}", menu["insideViewport"], menu["rect"])
                    snap("desktop_composer_menu")

                    # The honest door opens the Momkin web app (real action, not a dead control).
                    if tag == "en_light_1440":
                        page.click('[data-testid="open-web-models"]')
                        page.wait_for_timeout(120)
                        open_calls = page.evaluate("window.__CALLS__.invoke.filter((c) => c.cmd === 'open_external_url')")
                        check("open_web_models_invokes_web_url", len(open_calls) == 1 and open_calls[0]["args"].get("url") == "https://momkin.ly/app", open_calls)

                    # ---- switch to Smart inside the menu -> chip updates + animates ----
                    page.click('[data-testid="mode-smart"]')
                    page.wait_for_function("document.getElementById('composer-mode-chip-icon').dataset.icon === 'IconRoute'", timeout=4000)
                    after = page.evaluate("""() => ({
                      label: document.getElementById('composer-mode-chip-label').textContent,
                      icon: document.getElementById('composer-mode-chip-icon').dataset.icon,
                      pop: document.getElementById('composer-mode-chip-icon').classList.contains('pop'),
                      smartChecked: document.querySelector('[data-testid="mode-smart"]').getAttribute('aria-checked'),
                      menuOpen: !document.querySelector('[data-testid="composer-mode-menu"]').classList.contains('hidden'),
                    })""")
                    facts["metrics"][f"smart_{tag}"] = after
                    check(f"smart_switch_updates_chip_{tag}", after["icon"] == "IconRoute" and after["pop"] and after["smartChecked"] == "true" and after["label"].count("·") == 1, after)
                    snap("desktop_composer_smart")
                    page.keyboard.press("Escape")
                    page.wait_for_function("document.querySelector('[data-testid=\"composer-mode-menu\"]').classList.contains('hidden')", timeout=3000)
                    page.click('[data-testid="composer-mode-chip"]')
                    page.wait_for_selector('[data-testid="composer-mode-menu"]:not(.hidden)', timeout=3000)
                    page.click('[data-testid="mode-project"]')
                    page.wait_for_function("document.getElementById('composer-mode-chip-icon').dataset.icon === 'IconShield'", timeout=4000)
                    page.keyboard.press("Escape")

                    # ---- + menu holds skills + folder; slash popover opens from it ----
                    page.click('[data-testid="composer-plus"]')
                    page.wait_for_selector('[data-testid="composer-plus-menu"]:not(.hidden)', timeout=3000)
                    plus = page.evaluate("""() => ({
                      visible: !document.querySelector('[data-testid="composer-plus-menu"]').classList.contains('hidden'),
                      skills: !!document.querySelector('#composer-plus-menu [data-testid="composer-slash-btn"]'),
                      folder: !!document.querySelector('#composer-plus-menu [data-testid="folder-chip"]'),
                      insideViewport: (() => { const r = document.querySelector('[data-testid="composer-plus-menu"]').getBoundingClientRect(); return r.x >= 0 && r.right <= innerWidth + 1 && r.y >= 0; })(),
                    })""")
                    facts["metrics"][f"plus_{tag}"] = plus
                    check(f"plus_menu_skills_folder_{tag}", plus["visible"] and plus["skills"] and plus["folder"] and plus["insideViewport"], plus)
                    snap("desktop_composer_plus")
                    page.click('#composer-plus-menu [data-testid="composer-slash-btn"]')
                    page.wait_for_selector('[data-testid="slash-popover"]:not(.hidden)', timeout=4000)
                    slash = page.evaluate("""() => ({ open: !document.querySelector('[data-testid="slash-popover"]').classList.contains('hidden'), plusClosed: document.querySelector('[data-testid="composer-plus-menu"]').classList.contains('hidden'), count: document.querySelectorAll('[data-testid="slash-popover"] .slash-item').length })""")
                    check(f"slash_opens_from_plus_{tag}", slash["open"] and slash["plusClosed"] and slash["count"] >= 1, slash)
                    page.keyboard.press("Escape")

                    # ---- mic: honest message when no speech engine, never a crash ----
                    before_notes = page.evaluate("document.querySelectorAll('#thread-assistant .bubble.note').length")
                    page.click('[data-testid="composer-mic"]')
                    page.wait_for_timeout(200)
                    errs_after_mic = list(errs)
                    facts["metrics"][f"mic_{tag}"] = {"notes_before": before_notes, "errors": errs_after_mic}
                    check(f"mic_honest_no_crash_{tag}", len(errs_after_mic) == 0, errs_after_mic)

                    # ---- submit audit: what the desktop actually sends ----
                    page.evaluate("window.__CALLS__ = { fetch: [], invoke: [] }")
                    page.fill('[data-testid="composer-input"]', 'Hello from the desktop probe')
                    page.click('[data-testid="send-btn"]')
                    page.wait_for_timeout(250)
                    send_audit = page.evaluate("""() => {
                      const notes = Array.from(document.querySelectorAll('#thread-assistant .bubble.note')).map((e) => e.textContent || '');
                      const users = Array.from(document.querySelectorAll('#thread-assistant .bubble.user')).map((e) => e.textContent || '');
                      const calls = window.__CALLS__;
                      const leak = calls.invoke.some((c) => ['tier', 'effort', 'model', 'thinking_budget'].some((k) => k in (c.args || {})));
                      return {
                        fetchN: calls.fetch.length,
                        invokeN: calls.invoke.length,
                        invoke: calls.invoke.map((c) => c.cmd),
                        leak,
                        lastNote: notes.length ? notes[notes.length - 1] : '',
                        lastUser: users.length ? users[users.length - 1] : '',
                      };
                    }""")
                    facts["metrics"][f"send_{tag}"] = send_audit
                    check(f"chat_submit_no_model_call_{tag}", send_audit["fetchN"] == 0 and send_audit["invokeN"] == 0, send_audit)
                    check(f"chat_submit_scope_note_{tag}", "Momkin web app" in send_audit["lastNote"] and "desktop" in send_audit["lastNote"].lower() if loc == "en" else "تطبيق الويب Momkin" in send_audit["lastNote"], send_audit["lastNote"])
                    check(f"chat_submit_sends_no_tier_effort_{tag}", not send_audit["leak"] and "Hello from the desktop probe" in send_audit["lastUser"], send_audit)
                    snap("desktop_composer_after_send")

                    check(f"no_page_errors_{tag}", not errs, errs)
                    facts["errors"].extend([{"tag": tag, "error": e} for e in errs])
                    ctx.close()
        browser.close()

    facts["ok"] = not facts["failures"]
    (out / "desktop_composer_facts.json").write_text(json.dumps(facts, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"ok": facts["ok"], "checks": len(facts["checks"]), "failed": facts["failures"], "captures": len(facts["captures"])}, ensure_ascii=True))
    return 0 if facts["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
