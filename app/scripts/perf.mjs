// How smooth the studio feels: zooming out and moving between the drawers. Uses the mock designer (no AI account).
// Usage: node scripts/perf.mjs [saved-answer.json]
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';

const kids = [], cwd = new URL('..', import.meta.url);
const run = (cmd, args, env) => kids.push(spawn(cmd, args, { cwd, env: { ...process.env, ...env }, shell: process.platform === 'win32', stdio: 'ignore' }));
run('node', ['scripts/mock-model.mjs'], process.argv[2] ? { MOCK_DESIGN_FILE: process.argv[2] } : {});
run('npx', ['vite', '--port', '5198', '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { KW_AI_PROVIDER: 'ollama', OLLAMA_URL: 'http://127.0.0.1:11999', OLLAMA_MODEL: 'mock-designer' });
const BASE = 'http://127.0.0.1:5198/';
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await p.goto(BASE);
  await p.fill('#idea', 'A small cottage'); await p.press('#idea', 'Enter');
  await p.waitForSelector('[data-testid=facts]', { timeout: 60000 });
  await p.waitForTimeout(4500);
  await p.evaluate(() => {
    window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask' });
    window.__gaps = []; let t = performance.now(); const f = (n) => { window.__gaps.push(n - t); t = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  const report = async (name, act) => {
    const d0 = await p.evaluate(() => { window.__long = []; window.__gaps = []; return window.__kitmiStage.draws; });
    await act();
    const r = await p.evaluate((d) => { const g = [...window.__gaps].sort((a, b) => a - b); return { mode: window.__kitmiStage.slow ? 'slow' : window.__kitmiStage.lite ? 'lite' : 'full', draws: window.__kitmiStage.draws - d, longTasks: window.__long.length, longMs: window.__long.reduce((a, b) => a + b, 0), p95: Math.round(g[Math.floor(g.length * 0.95)]), worst: Math.round(g.at(-1)) }; }, d0);
    console.log(name.padEnd(24), JSON.stringify(r));
  };
  const cycle = async () => { for (const n of ['Steps', 'Pieces', 'Get it', 'Tweak']) { await p.click(`.k-dfront:has-text("${n}")`); await p.waitForTimeout(900); } };
  for (const n of ['Steps', 'Pieces', 'Get it', 'Tweak']) await report(`first ${n}`, async () => { await p.click(`.k-dfront:has-text("${n}")`); await p.waitForTimeout(900); });
  await report('drawers, second round', cycle);
  await p.keyboard.press('Escape'); await p.waitForTimeout(4500);
  await report('drawers, after a pause', cycle);
  await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  await report('closed, settling', () => p.waitForTimeout(4000));
  const dist = () => p.evaluate(() => { const s = window.__kitmiStage; return Math.round(s.cam.position.distanceTo(s.ctl.target)); });
  const near = await dist();
  await p.mouse.move(760, 350);
  await report('zooming out', async () => { for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, 400); await p.waitForTimeout(30); } });
  console.log('camera distance', near, '->', await dist());
} finally {
  await browser.close();
  for (const k of kids) { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(k.pid), '/T', '/F'], { stdio: 'ignore' }); k.kill(); }
}
