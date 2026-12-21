// Browser check of the optional AI interpreter path, against whatever provider the dev server was started with.
// No-cost test: start a mock model (see docs/testing/test-report.md) and run the dev server with
//   KW_AI_PROVIDER=ollama OLLAMA_URL=http://127.0.0.1:11999 npx vite
// then: node scripts/ai-smoke.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5173/';
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`); };
const send = async (text) => {
  await page.fill('#composer', text);
  await page.click('button[type=submit]:has-text("Send")');
  await page.waitForTimeout(300);
  await page.waitForSelector('.busy', { state: 'detached', timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(800);
};

try {
  await page.goto(BASE + '#/studio');
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  await page.waitForSelector('#composer');
  await page.waitForTimeout(800);
  const note = await page.locator('.interp-note').innerText();
  check('Interpreter label names the connected model', /Ollama|Claude/.test(note), note.trim());
  await send('a small red car');
  const chat = await page.locator('.chat').innerText();
  check('Reply says which model interpreted it', /Interpreted by/.test(chat));
  check('Design was generated', await page.locator('.stage canvas').count() === 1, (await page.locator('.stage-stats').innerText().catch(() => '')).replace(/\n/g, ' '));
  await page.uncheck('.interp-note input[type=checkbox]');
  check('Toggle switches back to the rule-based parser', /rule-based/.test(await page.locator('.interp-note').innerText()));
  await send('make it blue');
  check('Rule-based edit still works with AI switched off', !/Interpreted by.*\n.*blue/i.test(await page.locator('.chat').innerText()));
  check('No page errors', errors.length === 0, errors.join(' | '));
} catch (e) { check('run', false, String(e)); }
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
