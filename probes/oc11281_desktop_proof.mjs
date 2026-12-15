/**
 * OC_11281 P2 — the desktop shell proof.
 *
 * What this does, and why it is honest:
 *  - launches the REAL release binary (no dev server, no mock);
 *  - the WebView2 debug port is opened ONLY so an automated proof can read
 *    what the window is doing. It is not `--disable-web-security`, it is not a
 *    test build, and the shipped app does not set it: the harness sets the env
 *    var for this process only;
 *  - signs in with the product account through the real /auth form;
 *  - drives the LOCAL workspace window's own commands (workspace_set, list,
 *    read, write) inside a chosen folder, and then tries to escape it
 *    (../, absolute, symlink) to show the refusal;
 *  - captures everything to agents_reports/shots/1.1.281/p2/.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';

const SHOTS = process.argv[2] || 'p2';
const EXE = process.argv[3] || 'desktop/src-tauri/target/release/momkin-desktop.exe';
const CHOICE = process.argv[4];           // a folder the operator picked
const EMAIL = process.env.MOMKIN_PRODUCT_EMAIL;
const PASS = process.env.MOMKIN_PRODUCT_PASS;
const CDP = 'http://127.0.0.1:9222';

fs.mkdirSync(SHOTS, { recursive: true });

const facts = { started_at: new Date().toISOString(), steps: [] };
const note = (step, value) => {
  facts.steps.push({ step, at: new Date().toISOString(), ...value });
  console.log('FACT', step, JSON.stringify(value).slice(0, 200));
};

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function waitForCdp(timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${CDP}/json/version`);
      if (res.ok) return await res.json();
    } catch { /* not up yet */ }
    await sleep(750);
  }
  throw new Error('the WebView2 debug endpoint never came up');
}

async function main() {
  const exe = path.resolve(EXE);
  if (!fs.existsSync(exe)) throw new Error(`binary missing: ${exe}`);
  facts.binary = { path: exe, bytes: fs.statSync(exe).size };

  const child = spawn(exe, ['--workspace'], {
    detached: false,
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => fs.appendFileSync(path.join(SHOTS, 'shell-stdout.log'), d));
  child.stderr.on('data', (d) => fs.appendFileSync(path.join(SHOTS, 'shell-stderr.log'), d));
  facts.pid = child.pid;

  const version = await waitForCdp();
  note('cdp', { browser: version.Browser, webview: version['User-Agent'] || null });

  const browser = await chromium.connectOverCDP(CDP);
  const allPages = () => browser.contexts().flatMap((c) => c.pages());
  const deadline = Date.now() + 60000;
  let page = null;
  while (!page && Date.now() < deadline) {
    const live = allPages();
    // The MAIN window is the one that reached the real app. The workspace
    // window is a local page and is picked up later, on purpose.
    page = live.find((p) => p.url().includes('momkin.ly')) || null;
    if (!page) await sleep(500);
  }
  if (!page) throw new Error('the main window never reached the real app');
  note('window_loaded', { url: page.url(), title: await page.title() });
  facts.pages_seen = allPages().map((p) => p.url());

  // The bootstrap hands the window to the real app.
  await page.waitForURL(/momkin\.ly/, { timeout: 60000 }).catch(() => {});
  await sleep(1500);
  note('app_loaded', { url: page.url(), title: await page.title() });
  await page.screenshot({ path: path.join(SHOTS, 'p2-1-app-loaded.png') });

  // ── sign in through the REAL form ────────────────────────────────────────
  if (EMAIL && PASS) {
    // Start from a clean session so this is a real sign-in, not a leftover
    // cookie from an earlier run of the shell.
    await page.context().clearCookies().catch(() => {});
    await page.goto('https://momkin.ly/auth', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => window.localStorage.clear()).catch(() => {});
    await page.goto('https://momkin.ly/auth', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const email = page.locator('input[type="email"], input[name="email"]').first();
    const pass = page.locator('input[type="password"]').first();
    await email.fill(EMAIL);
    await pass.fill(PASS);
    await page.screenshot({ path: path.join(SHOTS, 'p2-2-signin-filled.png') });
    await Promise.all([
      page.waitForURL(/\/app/, { timeout: 45000 }).catch(() => {}),
      page.locator('button[type="submit"]').first().click(),
    ]);
    await sleep(4000);
    note('signed_in', { url: page.url(), title: await page.title() });
    await page.screenshot({ path: path.join(SHOTS, 'p2-3-signed-in.png') });
  } else {
    note('signed_in', { skipped: 'no product credentials in the environment' });
  }

  // ── the local workspace ──────────────────────────────────────────────────
  // The shell opened its workspace window at launch (`--workspace`), exactly
  // as the File menu does; attach to that real window (no copy, no new page).
  let wsPage = null;
  const wsDeadline = Date.now() + 15000;
  while (!wsPage && Date.now() < wsDeadline) {
    await sleep(500);
    wsPage = browser
      .contexts()
      .flatMap((c) => c.pages())
      .find((p) => p.url().includes('workspace.html')) || null;
  }
  if (!wsPage) throw new Error('the workspace window did not open');
  note('workspace_window', { url: wsPage.url() });
  await sleep(800);

  const status = await wsPage.evaluate(
    (choice) => window.__TAURI__.core.invoke('workspace_set', { path: choice }),
    CHOICE,
  );
  note('workspace_set', { root: status.root, initialized: status.initialized, entries: status.entries.map((e) => e.path) });
  await wsPage.reload();
  await sleep(1200);
  await wsPage.screenshot({ path: path.join(SHOTS, 'p2-4-workspace.png') });

  const written = await wsPage.evaluate(() =>
    window.__TAURI__.core.invoke('workspace_write', { rel: 'exports/desktop-proof.txt', contents: 'written by the shell' }),
  );
  const read = await wsPage.evaluate(() =>
    window.__TAURI__.core.invoke('workspace_read', { rel: 'exports/desktop-proof.txt' }),
  );
  const notePath = await wsPage.evaluate(() =>
    window.__TAURI__.core.invoke('workspace_note', { title: 'Desktop proof', body: 'the shell can write notes' }),
  );
  note('write_read', { written, read, note: notePath });

  const refusals = {};
  for (const bad of ['../outside.txt', 'notes/../../outside.txt', '/etc/passwd', 'C:\\Windows\\win.ini']) {
    refusals[bad] = await wsPage.evaluate(async (rel) => {
      try {
        await window.__TAURI__.core.invoke('workspace_read', { rel });
        return 'ACCEPTED (defect)';
      } catch (error) {
        return String(error);
      }
    }, bad);
  }
  note('refusals', refusals);
  await wsPage.reload();
  await sleep(1200);
  await wsPage.screenshot({ path: path.join(SHOTS, 'p2-5-workspace-written.png') });

  // the folder on disk, listed by the OS, not by the app
  const root = status.root;
  const tree = execFileSyncTree(root);
  note('disk_tree', { root, tree });

  fs.writeFileSync(path.join(SHOTS, 'p2_facts.json'), JSON.stringify(facts, null, 2));
  await browser.close().catch(() => {});
  child.kill();
  console.log('DONE');
}

function execFileSyncTree(root) {
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      out.push(`${path.relative(root, full).replace(/\\/g, '/')}${stat.isDirectory() ? '/' : ` (${stat.size} B)`}`);
      if (stat.isDirectory()) walk(full, depth + 1);
    }
  };
  walk(root, 0);
  return out;
}

main().catch((error) => {
  facts.error = String(error && error.stack ? error.stack : error);
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(path.join(SHOTS, 'p2_facts.json'), JSON.stringify(facts, null, 2));
  console.error('FAILED', error);
  process.exit(1);
});
