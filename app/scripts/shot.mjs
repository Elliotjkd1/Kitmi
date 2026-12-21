// Screenshot the studio for one prompt. Dev aid for eyeballing geometry changes.
// Usage (dev server running): node scripts/shot.mjs "a red sports car with a spoiler" ../docs/testing/screenshots/30-car.png
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const [prompt, out = 'shot.png', base = 'http://127.0.0.1:5173/'] = process.argv.slice(2);
if (!prompt) { console.error('usage: node scripts/shot.mjs "<prompt>" [out.png] [baseUrl]'); process.exit(2); }
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base + '#/studio');
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForSelector('#composer');
await page.waitForTimeout(600);
await page.fill('#composer', prompt);
await page.click('button[type=submit]:has-text("Send")');
await page.waitForSelector('.stage canvas', { timeout: 60000 });
await page.waitForSelector('.busy', { state: 'detached', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1500);
await page.locator('.stage').screenshot({ path: out });
console.log((await page.locator('.stage-stats').innerText()).replace(/\n/g, ' | '));
await browser.close();
