/**
 * OC_11285 P1.3 - the shell's own pages, rendered from the SHIPPED file.
 *
 * What this proves and what it does not:
 *  - It renders `desktop/ui/index.html` itself, with `window.__TAURI__` stubbed
 *    to the two answers the Rust side gives (`workspace_status` with no root,
 *    then with a root). That is the real first-run and offline UI the shell
 *    loads on launch.
 *  - It does NOT claim the native window: this machine has no linker for the
 *    Tauri crate this round, so the captured surface is the page, not the app.
 *    The report says exactly that.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const requireFromFrontend = createRequire(
  new URL("../frontend/package.json", import.meta.url),
);
const { chromium } = requireFromFrontend("playwright");

const OUT = path.resolve("agents_reports/shots/1.1.285/p1");
fs.mkdirSync(OUT, { recursive: true });
const SHELL = pathToFileURL(path.resolve("desktop/ui/index.html")).href;

function findChromium() {
  const home = process.env.LOCALAPPDATA || "";
  return [
    process.env.MOMKIN_CHROMIUM,
    path.join(home, "ms-playwright", "chromium-1255", "chrome-win64", "chrome.exe"),
    path.join(home, "ms-playwright", "chromium-1248", "chrome-win64", "chrome.exe"),
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ]
    .filter(Boolean)
    .find((candidate) => fs.existsSync(candidate));
}

const browser = await chromium.launch({ headless: true, executablePath: findChromium() });
const facts = { captures: [], checks: {}, errors: [] };

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name) });
  facts.captures.push(name);
}

async function openShell({ root, offline, width, height }) {
  const context = await browser.newContext({ viewport: { width, height }, locale: "en-US" });
  await context.addInitScript(
    ({ root }) => {
      window.__TAURI__ = {
        core: {
          invoke: async (cmd) => {
            if (cmd === "workspace_status") {
              return {
                root,
                initialized: Boolean(root),
                entries: [],
                missing: [],
              };
            }
            return null;
          },
        },
      };
    },
    { root },
  );
  const page = await context.newPage();
  page.on("pageerror", (err) => facts.errors.push(`${err.message}`));
  if (offline) {
    // The health probe must fail: that is what the offline card is for.
    await page.route("**/v1/health", (route) => route.abort());
    await page.route("https://api.momkin.ly/**", (route) => route.abort());
  }
  await page.goto(SHELL, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  return { context, page };
}

try {
  // 1. First run: no folder chosen yet, so the page explains the choice.
  for (const [name, width, height] of [
    ["firstrun_1440.png", 1440, 900],
    ["firstrun_390.png", 390, 844],
  ]) {
    const { context, page } = await openShell({ root: null, offline: false, width, height });
    const visible = await page.locator("#firstrun").isVisible();
    facts.checks[`firstrun_visible_${width}`] = visible;
    const arabic = await page.locator("#firstrun p[lang='ar']").innerText();
    facts.checks[`firstrun_arabic_line_${width}`] = arabic.length > 0;
    await shot(page, name);
    await context.close();
  }

  // 2. Offline with a folder already chosen: honest state, workspace door open.
  const { context, page } = await openShell({
    root: "C:\\Users\\Reader\\Documents\\momkin-workspace",
    offline: true,
    width: 1440,
    height: 900,
  });
  facts.checks.offline_visible = await page.locator("#offline").isVisible();
  facts.checks.offline_mentions_workspace = (await page.locator("#offline").innerText())
    .toLowerCase()
    .includes("workspace");
  await shot(page, "offline_1440.png");
  await context.close();

  facts.checks.errors = facts.errors.length;
} catch (error) {
  facts.errors.push(`fatal: ${error?.message ?? String(error)}`);
} finally {
  fs.writeFileSync(path.join(OUT, "shell_facts.json"), JSON.stringify(facts, null, 2) + "\n");
  console.log(JSON.stringify(facts.checks));
  await browser.close();
}
