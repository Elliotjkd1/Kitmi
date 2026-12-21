// Headless browser walkthrough of the main customer journey (uses the locally installed Edge/Chrome via playwright-core).
// Usage: start the dev server (npm run dev), then: node scripts/smoke.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5173/';
const OUT = new URL('../../docs/testing/screenshots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`); };
const shot = (n) => page.screenshot({ path: new URL(`${n}.png`, OUT).pathname.replace(/^\/([A-Z]:)/, '$1') });
const send = async (text) => {
  await page.fill('#composer', text);
  await page.click('button[type=submit]:has-text("Send")');
  await page.waitForTimeout(400);
  await page.waitForSelector('.busy', { state: 'detached', timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(600);
};
const statText = () => page.locator('.stage-stats').innerText().catch(() => '');

try {
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.hero-viewer canvas', { timeout: 20000 });
  await page.waitForTimeout(1500);
  await shot('01-landing');
  check('Landing renders 3D showcase', await page.locator('.hero-viewer canvas').count() === 1);

  // Scenario A
  await page.click('.chip >> nth=0');
  await page.waitForSelector('.stage canvas', { timeout: 20000 });
  await page.waitForTimeout(1500);
  const a = await statText();
  await shot('02-scenario-a-castle');
  check('Scenario A: castle generated with price', /pieces/.test(a) && /\$\d/.test(a), a.replace(/\n/g, ' | '));
  const aPieces = Number((a.match(/(\d+)\s*pieces/) ?? [])[1]);

  // Scenario B
  await send('Make the towers taller, change the roofs to red, and keep both towers.');
  const b = await statText();
  const bPieces = Number((b.match(/(\d+)\s*pieces/) ?? [])[1]);
  await shot('03-scenario-b-modified');
  check('Scenario B: modification changes piece count', bPieces !== aPieces && bPieces > 0, `${aPieces} → ${bPieces}`);

  // smooth tiled tops on, then off again (later checks expect the plain model)
  await send('Give it a smooth tiled finish');
  const tPieces = Number(((await statText()).match(/(\d+)\s*pieces/) ?? [])[1]);
  await shot('03b-smooth-tiles');
  check('Smooth tiled tops add tile pieces', tPieces > bPieces, `${bPieces} → ${tPieces}`);
  await send('Show the studs again');
  check('Tiles removed on request', Number(((await statText()).match(/(\d+)\s*pieces/) ?? [])[1]) === bPieces);

  // parts tab + instructions
  await page.click('.tab:has-text("Parts")');
  await page.waitForTimeout(300);
  const rows = await page.locator('table.data tbody tr').count();
  await shot('04-parts');
  check('Parts list shows rows', rows > 0, `${rows} lots`);
  await page.click('.tab:has-text("Instructions")');
  await page.waitForTimeout(500);
  await page.click('button:has-text("Next ›")');
  await page.click('button:has-text("Next ›")');
  await page.waitForTimeout(500);
  await shot('05-instructions-step3');
  check('Instructions step navigation', /3/.test(await page.locator('.tab-body .price-big').first().innerText()));
  // printable manual with one rendered picture per step
  {
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('button:has-text("Printable instructions")')]);
    await popup.waitForSelector('.step img', { timeout: 60000 }).catch(() => {});
    const imgs = await popup.locator('.step img').count();
    const stepsN = await popup.locator('.step').count();
    await popup.setViewportSize({ width: 1200, height: 900 });
    await popup.locator('.step >> nth=4').scrollIntoViewIfNeeded();
    await popup.screenshot({ path: new URL('05b-printable-instructions.png', OUT).pathname.replace(/^\/([A-Z]:)/, '$1') });
    check('Printable instructions have a picture per step', stepsN > 0 && imgs === stepsN, `${imgs} pictures / ${stepsN} steps`);
    await popup.close();
  }

  // Customize
  await page.click('.tab:has-text("Customize")');
  await page.waitForTimeout(300);
  await shot('06-customize');

  // checkout
  await page.click('button:has-text("Order…")');
  await page.waitForSelector('.modal');
  await shot('07-checkout');
  await page.click('button:has-text("Place simulated order")');
  await page.waitForTimeout(300);
  check('Simulated checkout completes', await page.locator('text=Simulated order').count() > 0);
  await page.click('.modal button:has-text("Done")');

  // Inventory: Scenario C/D
  await page.goto(BASE + '#/inventory');
  await page.click('button:has-text("Sample starter tub")');
  await page.waitForTimeout(300);
  await shot('08-inventory');
  check('Inventory shows sample collection', (await page.locator('table.data').count()) > 0);

  await page.goto(BASE + '#/studio');
  await page.click('button:has-text("New")');
  await send('Create something using only the pieces I already own');
  await page.waitForTimeout(800);
  const c = await statText();
  await shot('09-scenario-c-owned');
  check('Scenario C: owned-only build has 0 missing', /\b0 missing/.test(c) || /Missing parts \$0/.test(c), c.replace(/\n/g, ' | '));

  await page.click('button:has-text("New")');
  await send('A small red house, use my bricks and buy the rest');
  const d = await statText();
  await shot('10-scenario-d-hybrid');
  check('Scenario D: hybrid shows missing count', /missing/.test(d), d.replace(/\n/g, ' | '));

  // Scenario E
  await page.click('button:has-text("New")');
  await send('Create a green turtle with a tiny red house on its back');
  await shot('11-scenario-e-turtle');
  check('Scenario E: composite turtle+house generated', /pieces/.test(await statText()));

  // Scenario F
  await page.click('button:has-text("New")');
  await send('Build a huge castle with four towers for under $5');
  await page.click('.tab:has-text("Overview")');
  await page.waitForTimeout(300);
  await shot('12-scenario-f-impossible');
  check('Scenario F: impossible budget disclosed', (await page.locator('text=Constraint not met').count()) > 0);

  // brick selection
  const canvas = page.locator('.stage canvas');
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(400);
  check('Clicking the model selects a brick', (await page.locator('.brick-info').count()) > 0);

  // persistence + inventory never consumed by previews/orders
  await page.waitForTimeout(400); // debounced save
  await page.goto(BASE + '#/projects');
  await page.reload();
  await page.waitForSelector('.project-row', { timeout: 5000 }).catch(() => {});
  const nProjects = await page.locator('.project-row').count();
  check('Projects persist across reload', nProjects >= 5, `${nProjects} projects`);
  check('Simulated order listed', (await page.locator('text=Simulated orders').count()) > 0);
  await page.goto(BASE + '#/inventory');
  const invTotal = await page.locator('.page-head .price-big').innerText();
  check('Inventory unchanged after designing (358 pieces)', /^358\b/.test(invTotal.trim()), invTotal.replace(/\n/g, ' '));
  // corrupted storage must not crash the app
  await page.evaluate(() => localStorage.setItem('kitwright:v1', JSON.stringify({ projects: 'oops', inventory: 5 })));
  await page.reload();
  await page.waitForTimeout(500);
  check('Survives malformed saved state', (await page.locator('.topbar').count()) === 1);

  // mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE);
  await page.waitForTimeout(1200);
  await shot('13-mobile-landing');
  await page.goto(BASE + '#/studio');
  await page.waitForTimeout(1500);
  await shot('14-mobile-studio');
} catch (e) {
  check('Walkthrough completed without exceptions', false, String(e).slice(0, 300));
} finally {
  const relevant = errors.filter((e) => !/favicon|DevTools|GPU stall|WebGL/i.test(e));
  check('No console errors', relevant.length === 0, relevant.slice(0, 5).join(' || '));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
