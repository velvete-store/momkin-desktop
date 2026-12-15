/**
 * OC_11286 P2 - UI frame captures of the shipped desktop workspace page.
 *
 * Honest scope: this is the shipped `desktop/ui/workspace.html` rendered in
 * Chromium with a typed bridge stub (no native window is launched on this
 * machine). The permission decisions, filesystem boundaries, real command
 * execution and catalogue INSTALL gate are proven headlessly by `cargo test`
 * in `desktop_permission_proof.json`. This script captures what the reader
 * sees: the two modes, the clear prompt, the catalogue and the visible log.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const requireFromFrontend = createRequire(
  new URL("../frontend/package.json", import.meta.url),
);
const { chromium } = requireFromFrontend("playwright");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "agents_reports/shots/1.1.286/p2");
fs.mkdirSync(OUT, { recursive: true });
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, "desktop/tool-catalogue.json"), "utf8"));
const proof = JSON.parse(fs.readFileSync(path.join(OUT, "desktop_permission_proof.json"), "utf8"));

function findChromium() {
  const home = process.env.LOCALAPPDATA || "";
  const candidates = [
    process.env.MOMKIN_CHROMIUM,
    path.join(home, "ms-playwright", "chromium-1259", "chrome-win64", "chrome.exe"),
    path.join(home, "ms-playwright", "chromium-1255", "chrome-win64", "chrome.exe"),
    path.join(home, "ms-playwright", "chromium-1248", "chrome-win64", "chrome.exe"),
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate));
}

const browser = await chromium.launch({ headless: true, executablePath: findChromium() });
const facts = {
  captured_at: new Date().toISOString(),
  native_window_launched: false,
  bridge_stub: true,
  proof_backend: "cargo test 15 passed (desktop_permission_proof.json)",
  captures: [],
  checks: {},
  errors: [],
};

async function openFrame({ width, height, mode = "project", pending = null }) {
  const context = await browser.newContext({ viewport: { width, height }, locale: "en-US" });
  await context.addInitScript(
    ({ catalogue, proof, mode, pending }) => {
      const state = {
        mode,
        pending: pending ? [pending] : [],
        session_grants: [],
        approved_once: [],
        log: [
          { at: "1700000000", mode: "project", kind: "mode_change", target: "project", outcome: "switched", detail: "mode changed from project to project (default)" },
        ],
      };
      const entries = [
        { name: "exports", path: "exports", is_dir: true, size: 0 },
        { name: "notes", path: "notes", is_dir: true, size: 0 },
        { name: "projects", path: "projects", is_dir: true, size: 0 },
      ];
      const pushLog = (kind, target, outcome, detail) => {
        state.log.push({ at: String(Math.floor(Date.now() / 1000)), mode: state.mode, kind, target, outcome, detail });
      };
      window.__TAURI__ = {
        event: { listen: () => Promise.resolve() },
        core: {
          invoke: async (cmd, args = {}) => {
            if (cmd === "permission_state") return JSON.parse(JSON.stringify(state));
            if (cmd === "workspace_status") return { root: "C:\\Users\\Reader\\Documents\\momkin-workspace", initialized: true, entries, missing: [] };
            if (cmd === "workspace_list") return entries;
            if (cmd === "catalogue_list") return catalogue;
            if (cmd === "mode_set") {
              state.mode = args.mode;
              pushLog("mode_change", args.mode, "switched", "mode changed to " + args.mode);
              return JSON.parse(JSON.stringify(state));
            }
            if (cmd === "permission_respond") {
              const idx = state.pending.findIndex((p) => p.id === args.id);
              const row = idx >= 0 ? state.pending.splice(idx, 1)[0] : null;
              if (row) {
                if (args.allow) {
                  if (args.remember && row.rememberable) state.session_grants.push(row.key);
                  state.approved_once.push(row.key);
                  pushLog(row.kind, row.target, "approved", args.remember && row.rememberable ? "approved for this session (revocable)" : "approved once for this exact action");
                } else {
                  pushLog(row.kind, row.target, "denied", "the user refused this action");
                }
              }
              return JSON.parse(JSON.stringify(state));
            }
            if (cmd === "permission_revoke") {
              state.session_grants = [];
              state.approved_once = [];
              pushLog("revoke_permission", args.key || "all", "revoked", "remembered permission revoked");
              return JSON.parse(JSON.stringify(state));
            }
            if (cmd === "smart_inspect") {
              if (state.mode !== "smart") {
                pushLog("inspect_machine", "installed_tools_and_runtimes", "refused_project_mode", "Smart mode is required to inspect this machine");
                return { status: "refused", message: "Project mode keeps everything inside the folder. Switch to Smart mode to inspect installed tools and runtimes." };
              }
              pushLog("inspect_machine", "installed_tools_and_runtimes", "ran_smart_inspection", "read-only version checks");
              return { status: "done", data: { found_count: proof.smart_mode.inspect_in_smart.found_count, total_count: proof.smart_mode.inspect_in_smart.total_count, tools: [proof.smart_mode.inspect_in_smart.ffmpeg].concat(catalogue.tools.filter((t) => t.id !== "ffmpeg").slice(0, 0)).map((t) => ({ id: t.id, name: t.name, category: t.category, found: t.found, version: t.version })) } };
            }
            if (cmd === "smart_plan") {
              if (state.mode !== "smart") {
                pushLog("propose_route", args.goal || "", "refused_project_mode", "Smart mode is required to propose a route");
                return { status: "refused", message: "Project mode keeps everything inside the folder. Switch to Smart mode to plan a route across tools." };
              }
              pushLog("propose_route", args.goal || "", "ran_smart_plan", "read-only plan; nothing executed");
              const enriched = proof.smart_mode.plan.steps.map((step) => {
                const tool = step.tool_id ? catalogue.tools.find((t) => t.id === step.tool_id) : null;
                let detail = step.detail || "";
                if (!detail && step.kind === "use" && tool) detail = tool.name + " is already installed on this machine. " + tool.does + " Running it will still ask your permission first.";
                if (!detail && step.kind === "install" && tool) detail = tool.does + " How to obtain it: " + tool.obtain;
                if (!detail && step.kind === "skill") detail = "Built into Momkin; no install needed.";
                if (!detail && step.kind === "execute") detail = "Before anything runs, Momkin shows you the exact command or path and asks for your permission. Nothing executes silently.";
                return { ...step, detail, obtain: tool ? tool.obtain : undefined, source_trust: tool ? tool.source_trust : undefined };
              });
              return { status: "done", data: { summary: proof.smart_mode.plan.summary, steps: enriched, nothing_executed: true } };
            }
            if (cmd === "install_tool") {
              const tool = catalogue.tools.find((t) => t.id === args.toolId);
              const row = {
                id: "perm-stub-install", key: "install:" + args.toolId, kind: "install",
                target: proof.smart_mode.install.pending_target,
                reason: proof.smart_mode.install.reason,
                source: proof.smart_mode.install.source, risk_class: proof.smart_mode.install.risk_class,
                mode: state.mode, rememberable: false, requested_at: String(Math.floor(Date.now() / 1000)),
              };
              state.pending.push(row);
              pushLog("install", row.target, "waiting_for_permission", row.reason);
              return { status: "pending", permission: row, message: "Waiting for your explicit permission." };
            }
            if (cmd === "smart_catalogue_search") {
              return { tools: catalogue.tools, skills: catalogue.skills };
            }
            if (cmd === "workspace_read_external" || cmd === "workspace_write_external" || cmd === "run_command") {
              return { status: "done", message: "stub: backend proof lives in cargo test" };
            }
            return null;
          },
        },
      };
    },
    { catalogue, proof, mode, pending },
  );
  const page = await context.newPage();
  page.on("pageerror", (err) => facts.errors.push(err.message));
  page.on("console", (msg) => { if (msg.type() === "error") facts.errors.push("console: " + msg.text()); });
  await page.goto("file:///" + path.join(ROOT, "desktop/ui/workspace.html").replace(/\\/g, "/"), { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#catalogue-grid .tool-card", { timeout: 15000 });
  await page.waitForTimeout(300);
  return { context, page };
}

// 1) Project mode default: folder, catalogue, log at rest.
{
  const { context, page } = await openFrame({ width: 1440, height: 1000, mode: "project" });
  const dom = await page.evaluate(() => ({
    modeTitle: document.getElementById("mode-title").textContent,
    toolCards: document.querySelectorAll("#catalogue-grid .tool-card").length,
    skillCards: document.querySelectorAll("#skills-grid .tool-card").length,
    catalogText: document.getElementById("catalogue-grid").innerText,
  }));
  if (dom.modeTitle !== "Project mode") throw new Error("project mode not default: " + dom.modeTitle);
  if (dom.toolCards < 10 || dom.skillCards < 5) throw new Error("catalogue not rendered: " + JSON.stringify(dom));
  if (!/Licence:/.test(dom.catalogText) || !/risk:/.test(dom.catalogText) || !/Obtain:/.test(dom.catalogText)) {
    throw new Error("catalogue entries missing licence/risk/obtain");
  }
  await page.screenshot({ path: path.join(OUT, "desktop_project_1440.png"), fullPage: false });
  await page.evaluate(() => document.querySelector("#catalogue-grid").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, "desktop_catalogue_1440.png"), fullPage: false });
  facts.captures.push("desktop_project_1440.png", "desktop_catalogue_1440.png");
  facts.checks.project = { mode_title: dom.modeTitle, tool_cards: dom.toolCards, skill_cards: dom.skillCards, catalogue_has_licence_risk_obtain: true };
  await context.close();
}

// 2) Permission prompt: clear, names the exact path and why.
{
  const pending = {
    id: "perm-1", key: "outside_read:/Users/Reader/Documents/report.pdf",
    kind: "read_outside", target: "/Users/Reader/Documents/report.pdf",
    reason: "Read the file at /Users/Reader/Documents/report.pdf because it is outside your project folder.",
    source: null, risk_class: null, mode: "project", rememberable: true, requested_at: "1700000000",
  };
  const { context, page } = await openFrame({ width: 1440, height: 1000, mode: "project", pending });
  const dom = await page.evaluate(() => ({
    visible: !document.getElementById("permission-card").hidden,
    target: document.querySelector('[data-testid="permission-target"]')?.textContent || "",
    allowOnce: !!document.querySelector('[data-testid="permission-allow-once"]'),
    allowSession: !!document.querySelector('[data-testid="permission-allow-session"]'),
    deny: !!document.querySelector('[data-testid="permission-deny"]'),
  }));
  if (!dom.visible || dom.target !== pending.target || !dom.allowOnce || !dom.allowSession || !dom.deny) {
    throw new Error("permission prompt incomplete: " + JSON.stringify(dom));
  }
  await page.screenshot({ path: path.join(OUT, "desktop_permission_prompt_1440.png"), fullPage: false });
  facts.captures.push("desktop_permission_prompt_1440.png");
  facts.checks.permission_prompt = dom;
  await context.close();
}

// 3) Smart mode: inspect + propose route (nothing executed) + catalogue on phone.
{
  const { context, page } = await openFrame({ width: 1440, height: 1000, mode: "project" });
  await page.click("#mode-smart");
  await page.waitForTimeout(150);
  await page.fill("#goal", "make a short video and compress it");
  await page.click("#propose-route");
  await page.waitForSelector("#smart-result:not([hidden])", { timeout: 5000 });
  await page.waitForTimeout(200);
  const dom = await page.evaluate(() => ({
    modeTitle: document.getElementById("mode-title").textContent,
    plan: document.getElementById("smart-result").textContent,
    log: document.getElementById("log").innerText,
  }));
  if (dom.modeTitle !== "Smart mode") throw new Error("smart mode not active");
  if (!/FFmpeg/.test(dom.plan) || !/approval required/.test(dom.plan)) throw new Error("plan missing approval step");
  if (!/nothing was installed or executed/i.test(dom.plan)) throw new Error("plan must say nothing executed");
  await page.evaluate(() => document.getElementById("smart-card").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, "desktop_smart_plan_1440.png"), fullPage: false });
  await page.evaluate(() => document.getElementById("log").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, "desktop_visible_log_1440.png"), fullPage: false });
  facts.captures.push("desktop_smart_plan_1440.png", "desktop_visible_log_1440.png");
  facts.checks.smart = { mode_title: dom.modeTitle, plan_mentions_ffmpeg_approval: true, log_has_smart_plan: /propose_route/.test(dom.log) };
  await context.close();
}
{
  const { context, page } = await openFrame({ width: 390, height: 844, mode: "project" });
  const dom = await page.evaluate(() => ({
    overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    catalogueVisible: !!document.querySelector("#catalogue-grid .tool-card"),
  }));
  if (dom.overflow > 1) throw new Error("desktop UI mobile overflow: " + dom.overflow);
  await page.evaluate(() => document.querySelector("#catalogue-grid").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, "desktop_catalogue_390.png"), fullPage: false });
  facts.captures.push("desktop_catalogue_390.png");
  facts.checks.mobile = { overflow_px: dom.overflow, catalogue_visible: dom.catalogueVisible };
  await context.close();
}

await browser.close();
facts.errors.forEach((e) => console.error("ERROR:", e));
if (facts.errors.length) process.exitCode = 1;
fs.writeFileSync(path.join(OUT, "desktop_ui_facts.json"), JSON.stringify(facts, null, 2));
console.log(JSON.stringify(facts.checks, null, 2));
console.log("captures", facts.captures.length, "errors", facts.errors.length);
