// node review/shoot-loader.mjs OUTDIR: screenshots of the loading screen and the chat while a (mock) designer works
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const OUT = process.argv[2].replace(/\/?$/, '/');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const kids = [];
const run = (cmd, args, env = {}) => { const c = spawn(cmd, args, { cwd: new URL('..', import.meta.url), env: { ...process.env, ...env }, shell: true, stdio: 'ignore' }); kids.push(c); return c; };
run('node', ['scripts/mock-model.mjs'], { MOCK_DELAY_MS: '6000' });
run('npx', ['vite', '--port', '5199', '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { KW_AI_PROVIDER: 'ollama', OLLAMA_URL: 'http://127.0.0.1:11999', OLLAMA_MODEL: 'mock-designer' });
for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:5199/')).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:5199/#/studio');
  await page.fill('#composer', 'A cosy cottage with a red roof');
  await page.click('button[type=submit]:has-text("Send")');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}loader-first.png` });
  await page.waitForSelector('.stage canvas', { timeout: 60000 });
  await page.waitForSelector('.busy', { state: 'detached', timeout: 60000 }).catch(() => {});
  await page.fill('#composer', 'Make it taller');
  await page.click('button[type=submit]:has-text("Send")');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}loader-followup.png` });
  await page.waitForSelector('.busy', { state: 'detached', timeout: 60000 }).catch(() => {});
  await page.click('.tab:has-text("Parts")').catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}parts-sourcing.png` });
  console.log('saved');
} finally {
  await browser.close();
  for (const k of kids) spawnSync('taskkill', ['/pid', String(k.pid), '/T', '/F'], { stdio: 'ignore' });
}
