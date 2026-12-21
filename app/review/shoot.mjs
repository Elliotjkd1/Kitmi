// Screenshots of saved designer answers, replayed through the mock (no AI calls).
// node review/shoot.mjs OUTDIR name answer.json [name answer.json ...]  (OUTDIR relative to the repo root)
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
const OUTDIR = process.argv[2];
const pairs = []; for (let i = 3; i < process.argv.length; i += 2) pairs.push([process.argv[i], process.argv[i + 1]]);
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const OUT = new URL(`../../${OUTDIR.replace(/\/?$/, '/')}`, import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
for (const [name, file] of pairs) {
  const kids = [];
  const run = (cmd, args, env = {}) => { const c = spawn(cmd, args, { cwd: new URL('..', import.meta.url), env: { ...process.env, ...env }, shell: true, stdio: 'ignore' }); kids.push(c); return c; };
  run('node', ['scripts/mock-model.mjs'], { MOCK_DESIGN_FILE: file });
  run('npx', ['vite', '--port', '5199', '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { KW_AI_PROVIDER: 'ollama', OLLAMA_URL: 'http://127.0.0.1:11999', OLLAMA_MODEL: 'mock-designer' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:5199/')).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
  const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
    await page.goto('http://127.0.0.1:5199/#/studio');
    await page.fill('#composer', 'replay');
    await page.click('button[type=submit]:has-text("Send")');
    await page.waitForSelector('.stage canvas', { timeout: 60000 });
    await page.waitForSelector('.busy', { state: 'detached', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.locator('.stage').screenshot({ path: `${OUT}${name}.png` });
    await page.screenshot({ path: `${OUT}${name}-page.png` }); // whole studio: chat, overview, checks
    console.log('saved', name);
  } finally {
    await browser.close();
    for (const k of kids) spawnSync('taskkill', ['/pid', String(k.pid), '/T', '/F'], { stdio: 'ignore' });
  }
}
