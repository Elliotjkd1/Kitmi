// Headless browser walkthrough of the main customer journey (uses the locally installed Edge/Chrome via playwright-core).
// Self-contained and free: starts the mock designer (scripts/mock-model.mjs, not a model) and its own dev server on
// port 5199 wired to it, so no AI account is used. Usage: npm run qa:browser
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const BASE = 'http://127.0.0.1:5199/';
const kids = [];
const run = (cmd, args, env = {}) => { const c = spawn(cmd, args, { cwd: new URL('..', import.meta.url), env: { ...process.env, ...env }, shell: process.platform === 'win32', stdio: 'ignore' }); kids.push(c); return c; };
run('node', ['scripts/mock-model.mjs'], process.env.QA_SOFTWARE_3D ? { MOCK_SLOW_MS: '20000' } : {}); // slow 3D needs longer to look at a change in progress
run('npx', ['vite', '--port', '5199', '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { KW_AI_PROVIDER: 'ollama', OLLAMA_URL: 'http://127.0.0.1:11999', OLLAMA_MODEL: 'mock-designer' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
const status = await (await fetch(BASE + 'api/ai/status')).json();
if (status.provider !== 'ollama') { console.log('Refusing to run: the test server is not wired to the mock designer', status); kids.forEach((k) => k.kill()); process.exit(1); }
const OUT = new URL('../../docs/testing/screenshots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
// the graphics chip when there is one, otherwise software 3D (QA_SOFTWARE_3D=1 forces it; same checks)
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...(process.env.QA_SOFTWARE_3D ? ['--use-angle=swiftshader'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const watch = (p) => { p.on('console', (m) => { if (m.type() === 'error') errors.push(`${m.text()} ${m.location().url}`); }); p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`)); };
watch(page);
const results = [];
const began = Date.now();
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${Math.round((Date.now() - began) / 1000)}s] ${name}${detail ? ' — ' + detail : ''}`); };
const shot = (n, p = page) => p.screenshot({ path: fileURLToPath(new URL(`${n}.png`, OUT)) });

const settled = async (p = page) => {
  await p.waitForTimeout(400);
  await p.waitForSelector('[aria-label="Progress"]', { state: 'detached', timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(600);
};
/** A change is shown first; it only counts once it is kept. */
const keep = async (p = page) => { await p.click('button:has-text("Keep the change")', { timeout: 20000 }); await p.waitForSelector('[data-testid=facts]'); await p.waitForTimeout(600); };
/** Ask for a change to the open build. */
const send = async (text) => { await page.fill('#change', text); await page.click('button[type=submit]:has-text("Change it")'); await settled(); await keep(); };
/** Start a new build from Home. */
const sendNew = async (text) => { await page.click('.k-logo >> visible=true'); await page.fill('#idea', text); await page.click('button[type=submit]:has-text("Build it")'); await settled(); };
/** The facts line, plus the live notes on the drawer fronts (pieces you have, price). */
const statText = async (p = page) => [await p.locator('[data-testid=facts]').innerText().catch(() => ''), ...(await p.locator('.k-dfront i').allInnerTexts())].join('\n');
const pieces = async (p = page) => Number(((await statText(p)).match(/(\d+)\s*pieces/) ?? [])[1]);
const drawer = async (name) => { await page.click(`.k-dfront:has-text("${name}")`); await page.waitForTimeout(400); };
const shut = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); };
const AXE = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const axe = async (where, p = page) => {
  await p.waitForTimeout(500); // let the drawer finish sliding
  if (!(await p.evaluate(() => 'axe' in window))) await p.evaluate(AXE);
  const bad = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`));
  check(`Accessibility: no serious issues (${where})`, bad.length === 0, bad.join(' | '));
};

/** Saved data from before, broken data, phones and every width, then an idle stage. Own browser storage. */
const otherSizes = async () => {
  const phone = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  watch(phone);
  await phone.goto(BASE);

  // a project saved by the app before the redesign (scripts/fixtures: written by that version, not by hand)
  const old = readFileSync(new URL('./fixtures/saved-before-redesign.json', import.meta.url), 'utf8');
  await phone.goto(BASE + 'favicon.svg'); // put it there before the app starts, as in a real update
  await phone.evaluate((s) => localStorage.setItem('kitmi:v2', s), old);
  await phone.goto(BASE + '#/studio');
  await phone.waitForSelector('[data-testid=facts]', { timeout: 15000 }).catch(() => {});
  const was = JSON.parse(old), openOld = was.projects.find((p) => p.id === was.currentId), lastOld = openOld.versions.at(-1);
  await phone.waitForTimeout(500);
  const kept = await phone.evaluate(() => JSON.parse(localStorage.getItem('kitmi:v2')));
  check('Prices saved while Kitmi planned its own stock move to a real supplier', was.pricing.supplier === 'genuine-house-stock' && kept.pricing.supplier === 'compatible', `${was.pricing.supplier} → ${kept.pricing.supplier}`);
  check('A project saved before the redesign opens unchanged', (await phone.locator('h1').innerText()) === openOld.name && await pieces(phone) === lastOld.pieces && JSON.stringify([kept.projects, kept.inventory, kept.orders]) === JSON.stringify([was.projects, was.inventory, was.orders]), `${openOld.name}, ${await pieces(phone)} pieces, ${openOld.versions.length} versions`);

  // corrupted storage must not crash the app
  await phone.goto(BASE + 'favicon.svg');
  await phone.evaluate(() => localStorage.setItem('kitmi:v2', JSON.stringify({ projects: 'oops', inventory: 5 })));
  await phone.goto(BASE);
  await phone.waitForTimeout(500);
  check('Survives malformed saved state', (await phone.locator('.k-top').count()) === 1 && await phone.locator('#idea').count() === 1);

  // mobile
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.goto(BASE);
  await phone.waitForTimeout(1200);
  await shot('13-mobile-landing', phone);
  await phone.fill('#idea', 'A small cottage'); // the keyboard alone, from here to the last check
  await phone.press('#idea', 'Enter');
  await phone.waitForSelector('[data-testid=facts]', { timeout: 20000 });
  await phone.waitForTimeout(2500);
  await shot('14-mobile-studio', phone);
  const wide = [];
  for (const hash of ['#/', '#/studio', '#/hello', '#/inventory', '#/projects', '#/about']) {
    await phone.goto(BASE + hash);
    await phone.waitForTimeout(250);
    for (const w of [360, 390, 768, 1024, 1440, 1920]) { await phone.setViewportSize({ width: w, height: 844 }); await phone.waitForTimeout(60); if (await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(`${hash} at ${w}`); }
  }
  check('No sideways scrolling from 360 to 1920 px', wide.length === 0, wide.join(', '));

  // the stage must cost nothing once the picture has settled
  await phone.setViewportSize({ width: 390, height: 640 });
  await phone.goto(BASE + '#/studio');
  let last = -1, still = false;
  for (let i = 0; i < 30 && !still; i++) { const n = await phone.evaluate(() => window.__kitmiStage.draws); still = n === last; last = n; await phone.waitForTimeout(1500); }
  check('The stage stops drawing after settling', still && last > 0, `${last} frames`);
  await phone.close();
};

const noWebGL = async () => {
  // without WebGL the rest of the app still works
  const plain = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  watch(plain);
  await plain.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : get.call(this, t, ...r); }; });
  await plain.goto(BASE);
  const picture = await plain.locator('.k-roomy > img').count();
  await plain.fill('#idea', 'A small cottage');
  await plain.press('#idea', 'Enter');
  await plain.waitForSelector('[data-testid=facts]', { timeout: 20000 }).catch(() => {});
  check('Works without WebGL', picture === 1 && await plain.locator('text=3D is not available').count() === 1 && await plain.locator('.k-dfront').count() === 4);
  await plain.close();
};

/** A change in progress has its own screen, the shelf says so, and it can always be stopped. */
const changing = async () => {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  watch(p);
  const main = () => p.locator('main >> visible=true').innerText();
  const ask = async (id, text) => { await p.fill(id, text); await p.press(id, 'Enter'); };
  const stops = async () => Number(await (await fetch('http://127.0.0.1:11999/')).text());
  const stops0 = await stops();
  const toShelf = async () => { await p.click('.k-nav a:has-text("Shelf") >> visible=true'); await p.waitForSelector('h1:has-text("Your shelf")'); };
  const card = (n = 0) => p.locator('[data-testid=project]').nth(n);
  await p.goto(BASE);
  await ask('#idea', 'A small cottage, take your time');
  await p.waitForSelector('[aria-label="Progress"]');
  const first = await main();
  await toShelf();
  await card().waitFor();
  const building = await card().innerText();
  check('The shelf shows a build being designed', /Being built now/.test(building) && await card().locator('[data-testid=working] .k-mark').count() === 1, building.replace(/\n+/g, ' | '));
  await axe('Shelf while designing', p);
  await card().locator('button').click();
  await p.waitForSelector('[data-testid=facts]', { timeout: 40000 });
  await p.waitForTimeout(2200);
  const before = await pieces(p), stood = await p.evaluate(() => window.__kitmiStage.items.length);

  await ask('#change', 'Make it taller, take your time');
  await p.waitForSelector('[aria-label="Progress"]');
  await p.waitForTimeout(700);
  const model = () => p.evaluate(() => window.__kitmiStage.items.length);
  const bricks = await model(), second = await main();
  await shot('16-changing', p);
  check('A change has its own screen, with the build still in view', /Making your changes/.test(second) && !/Making your changes/.test(first) && await p.locator('.k-roomy > .k-stage').evaluate((e) => getComputedStyle(e).opacity) === '1' && bricks === stood && bricks > 50, `${bricks} bricks on the bench`);
  await axe('Making changes', p);
  await toShelf();
  await card().locator('img').waitFor();
  const editing = await card().innerText();
  await shot('17-shelf-changing', p);
  check('The shelf shows a build being changed', /Being changed now/.test(editing) && await card().locator('[data-testid=working] .k-mark').count() === 1, editing.replace(/\n+/g, ' | '));
  await p.waitForSelector('[data-testid=working]', { state: 'detached', timeout: 40000 });
  check('The shelf says a finished change is waiting', /1 version\b/.test(await card().innerText()) && await card().locator('[data-testid=waiting]').count() === 1);
  await card().locator('button').click();
  await p.waitForSelector('[data-testid=review]');
  await p.waitForFunction(() => document.querySelectorAll('.k-shot img').length === 2, null, { timeout: 30000 });
  await shot('18-review', p);
  const says = await p.locator('[data-testid=review]').innerText();
  check('A change shows before and after', /Before/.test(says) && /After/.test(says) && says.includes(String(before)) && /reshaped/.test(says), says.replace(/\n+/g, ' | ').slice(0, 200));
  await axe('Review', p);
  await p.reload();
  await p.click('button:has-text("Go back")', { timeout: 15000 });
  await p.waitForSelector('[data-testid=facts]');
  await p.waitForTimeout(400);
  check('Going back leaves the build alone and keeps the words', await pieces(p) === before && await p.locator('#change').inputValue() === 'Make it taller, take your time');
  await ask('#change', 'Make it taller');
  await keep(p);
  const taller = await pieces(p);
  await p.click('button:has-text("Undo last change")');
  await p.waitForTimeout(1200);
  check('Undo brings the build back, and does not offer to undo the undo', await pieces(p) === before && taller > before && await p.locator('button:has-text("Undo last change")').count() === 0);
  await ask('#change', 'Make it taller');
  await keep(p);
  const after = await pieces(p);
  check('The changed design replaces the old one', after > before, `${before} → ${after}`);

  // a designer that never answers
  await ask('#change', 'Make it blue, never answer');
  await p.waitForSelector('[aria-label="Progress"]');
  await toShelf();
  await p.click('.k-nav a:has-text("Build") >> visible=true');
  await p.click('button:has-text("Stop and keep my build")');
  await p.waitForSelector('[data-testid=facts]', { timeout: 5000 });
  await p.waitForTimeout(500);
  check('A stuck change can be stopped and the build is untouched', await pieces(p) === after && await p.locator('#change').inputValue() === 'Make it blue, never answer' && /Stopped\. Your build was not changed/.test(await main()));
  check('Stopping also stops the designer', await stops() === stops0 + 1);
  await ask('#change', 'Change the roof to red');
  await keep(p);
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('kitmi:v2')).projects[0].versions.length === 5, null, { timeout: 10000 });
  check('The next change works after stopping one', await p.waitForSelector('[data-testid=facts]').then(() => true));

  // closing the page in the middle of a change: the words are kept and can be sent again
  await ask('#change', 'Make it taller, never answer');
  await p.waitForSelector('[aria-label="Progress"]');
  await p.reload();
  await p.waitForSelector('text=This change was interrupted', { timeout: 5000 });
  await p.click('text=Back to my build');
  await p.waitForSelector('[data-testid=facts]');
  const words = await p.locator('#change').inputValue();
  await p.reload();
  await p.waitForSelector('[data-testid=facts]', { timeout: 5000 });
  check('A change cut off by a reload can be sent again', words === 'Make it taller, never answer');

  // reloading straight after pressing Build it must not lose the idea
  const quick = await browser.newPage();
  watch(quick);
  await quick.goto(BASE);
  await quick.fill('#idea', 'A quick cottage, never answer');
  await quick.press('#idea', 'Enter');
  await quick.waitForSelector('[aria-label="Progress"]');
  await quick.reload();
  await quick.waitForTimeout(800);
  check('An idea survives a reload right after it is sent', /A quick cottage/.test(await quick.locator('main >> visible=true').innerText()));
  await quick.close();

  // a design that finishes while another build is open, renamed meanwhile
  await p.click('.k-logo >> visible=true');
  await ask('#idea', 'A third cottage, take your time');
  await p.waitForSelector('[aria-label="Progress"]');
  await toShelf();
  await p.click('text=Rename or delete');
  await card(0).locator('input').fill('My own name');
  await card(0).locator('input').press('Enter');
  await p.click('.k-link:has-text("Done")');
  await card(1).locator('button').first().click();
  await p.waitForSelector('[data-testid=facts]');
  await p.fill('#change', 'a half-typed wish');
  const mineNow = await statText(p);
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('kitmi:v2')).projects[0].versions.length === 1, null, { timeout: 40000 });
  await p.waitForTimeout(500);
  check('A design finishing in the background leaves the open build alone', await statText(p) === mineNow && await p.locator('.k-dfront').count() === 4);
  await toShelf();
  check('A name given while it was being designed is kept', /My own name/.test(await card(0).innerText()));
  await card(0).locator('button').first().click();
  await p.waitForSelector('[data-testid=facts]');
  await toShelf();
  await card(1).locator('button').first().click();
  await p.waitForSelector('[data-testid=facts]');
  check('A half-typed change is still there after looking at another build', await p.locator('#change').inputValue() === 'a half-typed wish');
  const quiet = await stops();

  // another build stays usable to look at, and says why it cannot be changed yet
  await p.click('.k-logo >> visible=true');
  await ask('#idea', 'A second cottage, never answer');
  await p.waitForSelector('[aria-label="Progress"]');
  await toShelf();
  await card(1).locator('button').click();
  await p.waitForSelector('[data-testid=facts]');
  check('While one build is designed, another says why it has to wait', /still working on “Second cottage/.test(await main()));
  await toShelf();
  await p.click('text=Rename or delete');
  await p.click('[aria-label^="Delete Second"]');
  await p.click('.k-modal button:has-text("Delete it")');
  await p.waitForTimeout(500);
  check('Deleting a build that is being designed stops the designer', await stops() === quiet + 1 && await p.locator('[data-testid=project]').count() === 2);
  await p.close();
};

const journey = async () => {
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.k-roomy.is-home .k-stage canvas', { timeout: 20000 });
  await page.waitForTimeout(1500);
  await shot('01-landing');
  check('Landing renders 3D showcase', await page.locator('.k-roomy.is-home .k-stage canvas').count() === 1);
  await axe('Home');

  // Scenario A: a new design from the designer
  await page.click('text=Show me an idea');
  await page.click('button[type=submit]:has-text("Build it")');
  await page.waitForSelector('[data-testid=facts]', { timeout: 30000 });
  await page.waitForTimeout(2500);
  const a = await statText();
  await shot('02-scenario-a-design');
  check('Scenario A: design generated with price', /pieces/.test(a) && /\$\d/.test(a), a.replace(/\n/g, ' | '));
  check('The canvas is kept between Home and the studio', await page.locator('.k-stage canvas').count() === 1 && await page.evaluate(() => window.__kitmiStage.canvas.isConnected));
  await axe('Studio');
  await page.click('.k-link:has-text("Checked")');
  await page.waitForTimeout(400);
  check('Reply says which designer made it', /Designed by/.test(await page.locator('[data-testid=design-plan]').textContent()));
  await axe('Story');
  await shut();
  await page.goto(BASE + '#/about');
  await page.waitForSelector('[role=radio][aria-checked=true]');
  check('Designer model button names the connected designer', /mock-designer/.test(await page.locator('[aria-label="Designer"] [role=radio][aria-checked=true]').innerText()));
  await shot('15-prices');
  await axe('Prices');
  await page.click('.k-nav a:has-text("Build") >> visible=true');
  await page.waitForSelector('[data-testid=facts]');
  const aPieces = Number((a.match(/(\d+)\s*pieces/) ?? [])[1]);

  // Scenario B: edits
  await send('Change the roof to red');
  check('Edit keeps the design (same piece count after a colour change)', await pieces() === aPieces);
  await send('Make it taller');
  const bPieces = await pieces();
  await page.waitForTimeout(2000);
  await shot('03-scenario-b-modified');
  check('Scenario B: modification changes piece count', bPieces !== aPieces && bPieces > 0, `${aPieces} → ${bPieces}`);

  // smooth tiled tops on, then off again (later checks expect the plain model)
  await send('Give it a smooth tiled finish');
  const tPieces = await pieces();
  await page.waitForTimeout(2000);
  await shot('03b-smooth-tiles');
  check('Smooth tiled tops add tile pieces', tPieces > bPieces, `${bPieces} → ${tPieces}`);
  await send('Show the studs again');
  check('Tiles removed on request', await pieces() === bPieces);

  // versions: bring back the first design, then the latest one
  await page.click('.k-link:has-text("Checked")');
  await page.waitForTimeout(300);
  await page.locator('[aria-label="Versions"] [role=radio]').last().click();
  await page.waitForTimeout(2500);
  const nVersions = await page.locator('[aria-label="Versions"] [role=radio]').count();
  check('Restoring a version brings its design back as a new version', await pieces() === aPieces && nVersions === 6, `${await pieces()} pieces, ${nVersions} versions`);
  await page.locator('[aria-label="Versions"] [role=radio]').nth(1).click();
  await page.waitForTimeout(2500);
  await shut();

  // every piece of the parts list appears in exactly one step (panes and other pieces that come with a bigger part too)
  await drawer('Steps');
  let inSteps = 0;
  for (let i = await page.locator('.k-stack input').getAttribute('max'), n = 1; n <= Number(i); n++) {
    inSteps += (await page.locator('.k-steps .k-cell .k-num').allInnerTexts()).reduce((a, t) => a + parseInt(t), 0);
    if (n < Number(i)) await page.click('.k-steps button:has-text("Next")');
  }
  check('The steps use every piece in the list', inSteps === bPieces, `${inSteps} of ${bPieces}`);
  await shut();

  // parts list + instructions
  await drawer('Pieces');
  await axe('Pieces');
  await page.click('text=Show part numbers');
  await page.waitForTimeout(300);
  const rows = await page.locator('table.k-table tbody tr').count();
  await shot('04-parts');
  check('Parts list shows rows', rows > 0, `${rows} lots`);
  await page.click('text=Save the list');
  const files = [];
  for (const b of ['All pieces, CSV', 'Missing pieces, CSV', 'BrickLink wanted list']) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click(`button:has-text("${b}")`)]);
    files.push(readFileSync(await d.path(), 'utf8'));
  }
  const listed = files[0].trim().split('\n').slice(1).reduce((n, l) => n + Number(l.split(',')[2]), 0);
  check('Three part-list exports download with every piece', listed === bPieces && /Part,Color/.test(files[1]) && /<ITEMID>/.test(files[2]), `${listed} pieces in the CSV`);
  await drawer('Steps');
  await axe('Steps');
  await page.click('.k-steps button:has-text("Next")');
  await page.click('.k-steps button:has-text("Next")');
  await page.waitForTimeout(700);
  await shot('05-instructions-step3');
  check('Instructions step navigation', /^3$/.test((await page.locator('[data-testid=step]').innerText()).trim()));
  // printable manual with one rendered picture per step
  {
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('button:has-text("Print them all") >> visible=true')]);
    await popup.waitForSelector('.step img', { timeout: 60000 }).catch(() => {});
    const imgs = await popup.locator('.step img').count();
    const stepsN = await popup.locator('.step').count();
    await popup.setViewportSize({ width: 1200, height: 900 });
    await popup.locator('.step >> nth=4').scrollIntoViewIfNeeded();
    await popup.screenshot({ path: fileURLToPath(new URL('05b-printable-instructions.png', OUT)) });
    check('Printable instructions have a picture per step', stepsN > 0 && imgs === stepsN, `${imgs} pictures / ${stepsN} steps`);
    await popup.close();
  }
  await page.locator('.k-stack input').focus();
  await page.keyboard.press('End');
  await page.click('.k-steps button:has-text("Finish")');
  await page.waitForTimeout(300);
  check('Finishing the last step says "You built it!"', (await page.locator('h1').innerText()) === 'You built it!');

  // settings
  await drawer('Tweak');
  await shot('06-customize');
  await axe('Tweak');
  const kitPrice = async () => (await page.locator('.k-dfront:has-text("Get it") i').innerText()).trim();
  // a color can be changed at once, without the designer, and taken back
  {
    const inBuild = () => page.locator('[aria-label="Colors in this build"] button').evaluateAll((b) => b.map((x) => x.title));
    const was = await inBuild(), n0 = await pieces();
    await page.locator('[aria-label="Colors in this build"] button').first().click();
    await shot('06b-colors');
    await page.click('[aria-label="Change to Sand Green"]');
    await page.waitForTimeout(1200);
    const now = await inBuild();
    check('A color swap changes the build at once', now.includes('Sand Green') && !now.includes(was[0]) && await pieces() > 0, `${was.join(', ')} → ${now.join(', ')}, ${n0} → ${await pieces()} pieces`);
    await shut();
    await page.click('button:has-text("Undo last change")');
    await page.waitForTimeout(2500);
    await drawer('Tweak');
    check('A color swap can be undone', (await inBuild()).join() === was.join());
  }
  await page.locator('.k-in').last().fill('500');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  check('The budget says at once whether the build fits', /within your budget/.test(await page.locator('.k-drawer, main').last().innerText()));
  await page.locator('.k-in').last().fill('');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);

  await drawer('Get it');
  const before = await kitPrice();
  check('Get it says who sends the bricks and that nothing is a live stock check', /Kitmi keeps no stock/.test(await page.locator('[data-testid=sourcing]').innerText()) && /not a live stock check/.test(await page.locator('[data-testid=sourcing]').innerText()));
  await page.locator('select').selectOption('genuine-marketplace');
  await page.waitForTimeout(900);
  const other = await kitPrice();
  await page.locator('select').selectOption('compatible');
  await page.waitForTimeout(900);
  check('Changing the supplier prices the open build again', other !== before && await kitPrice() === before, `${before} → ${other}`);

  // checkout
  await axe('Get it');
  await page.click('button:has-text("Review order")');
  await page.waitForSelector('.k-modal');
  await page.waitForTimeout(400);
  await shot('07-checkout');
  await axe('Order');
  await page.click('button:has-text("Place practice order")');
  await page.waitForTimeout(300);
  check('Simulated checkout completes', await page.locator('.k-modal:has-text("Practice order placed")').count() > 0);
  await page.click('.k-modal button:has-text("Done")');

  // Inventory: Scenario C/D
  await page.goto(BASE + '#/inventory');
  await page.click('button:has-text("Add bricks")');
  await page.click('button:has-text("Sample starter tub")');
  await page.waitForTimeout(300);
  await shot('08-inventory');
  check('Inventory shows sample collection', (await page.locator('.k-cells .k-cell').count()) > 0);
  await axe('My bricks');

  await sendNew('Create something using only the pieces I already own');
  await page.waitForTimeout(1500);
  const c = await statText();
  await shot('09-scenario-c-owned');
  const own = c.match(/You have (\d+) of (\d+)/) ?? [];
  check('Scenario C: owned-only build has 0 missing', own[1] !== undefined && own[1] === own[2] && /You have every piece/.test(c), c.replace(/\n/g, ' | '));

  await sendNew('A small red house, use my bricks and buy the rest');
  await page.waitForTimeout(1500);
  const d = await statText();
  await shot('10-scenario-d-hybrid');
  check('Scenario D: hybrid shows missing count', /You have \d+ of \d+/.test(d) && /Missing pieces \$\d/.test(d), d.replace(/\n/g, ' | '));

  // choosing "missing" on an all-new design counts the bricks in the box first
  await sendNew('A small cottage');
  await drawer('Get it');
  await page.click('[role=radio]:has-text("Just what I am missing")');
  await page.waitForTimeout(700);
  const counted = (await statText()).match(/You have (\d+) of (\d+)/) ?? [];
  check('“Just what I am missing” never charges for owned bricks', Number(counted[1]) > 0 && await page.locator('[role=radio][aria-checked=true]:has-text("Just what I am missing")').count() === 1, counted[0] ?? 'nothing counted');
  await drawer('Pieces');
  await page.click('text=Only what I need to buy');
  const shown = (await page.locator('.k-cells .k-num').allInnerTexts()).reduce((a, t) => a + parseInt(t), 0);
  check('“Only what I need to buy” shows how many to buy', shown === Number(counted[2]) - Number(counted[1]), `${shown} pieces`);
  await shut();

  // a flat picture: opens from above, drawn with wedge plates, one connected build
  await sendNew('A hawk crest in off white, mithril green and black');
  await page.waitForTimeout(3000);
  await shot('19-crest');
  check('A crest is one connected flat picture with wedge plates', await page.locator('.k-link:has-text("every piece connects")').count() === 1 && await page.locator('button:has-text("Corner view")').count() === 1);
  await drawer('Pieces');
  check('The crest uses shaped pieces', await page.locator('.k-cells .k-cell:has-text("Wedge Plate")').count() >= 8, `${await page.locator('.k-cells .k-cell:has-text("Wedge Plate")').count()} kinds of wedge plate`);
  await page.waitForTimeout(1500);
  await shot('19b-crest-pieces');
  await shut();

  // Scenario E: an unclear request gets a question, not a made-up design
  await sendNew('asdf');
  check('Scenario E: unclear request gets a question', /What would you like me to build/.test(await page.locator('main').innerText()) && await page.locator('[data-testid=facts]').count() === 0);

  // Scenario F
  await sendNew('A big cottage for under $5');
  await page.waitForTimeout(2500);
  await shot('12-scenario-f-impossible');
  check('Scenario F: impossible budget disclosed', (await page.locator('text=Not everything fits yet').count()) > 0 && /over your \$5 budget/.test(await page.locator('main').innerText()));

  // on a phone the versions stay within reach, also with a warning on screen
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('text=Story and versions');
  check('Versions can be reached on a phone with a warning', await page.locator('[aria-label="Versions"] [role=radio]').count() === 1);
  await shut();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(1200);

  // brick selection
  const box = await page.locator('.k-stage canvas').boundingBox();
  await page.mouse.click(box.x + box.width * 0.52, box.y + box.height * 0.4);
  await page.waitForTimeout(400);
  check('Clicking the model selects a brick', (await page.locator('[data-testid=brick]').count()) > 0);

  // the camera: a cap on zooming out, and closing a drawer leads back to the whole build from its opening side
  const cam = () => page.evaluate(() => { const s = window.__kitmiStage, d = s.cam.position.clone().sub(s.ctl.target); return { dist: d.length(), max: s.ctl.maxDistance, dir: d.normalize().toArray() }; });
  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.4);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 500);
  await page.waitForTimeout(500);
  const far = await cam();
  check('Zooming out stops at a cap', far.dist <= far.max * 1.01 && far.max < 1000, `${Math.round(far.dist)} of ${Math.round(far.max)}`);
  await drawer('Pieces');
  await page.mouse.move(box.x + box.width * 0.5, box.y + 200); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.75, box.y + 260, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(500);
  const turned = await cam();
  await page.click('.k-dbar button:has-text("Close")');
  await page.waitForTimeout(1500);
  const back = await cam(), want = [0.62, 0.55, 0.75].map((x) => x / Math.hypot(0.62, 0.55, 0.75)), off = (d) => (Math.acos(Math.min(1, d.reduce((a, x, i) => a + x * want[i], 0))) * 180) / Math.PI;
  check('Closing a drawer returns to the opening view', off(turned.dir) > 10 && off(back.dir) < 2 && back.dist < far.dist && await page.locator('.k-open').count() === 0, `${Math.round(off(turned.dir))}° → ${off(back.dir).toFixed(1)}°`);

  // persistence + inventory never consumed by previews/orders
  await page.waitForTimeout(400); // debounced save
  await page.goto(BASE + '#/projects');
  await page.reload();
  await page.waitForSelector('[data-testid=project]', { timeout: 5000 }).catch(() => {});
  const nProjects = await page.locator('[data-testid=project]').count();
  check('Projects persist across reload', nProjects >= 5, `${nProjects} projects`);
  check('Simulated order listed', (await page.locator('text=Practice orders').count()) > 0 && (await page.locator('.k-table tbody tr:has-text("SIM-")').count()) === 1);
  await page.waitForSelector('[data-testid=project] img', { timeout: 30000 }).catch(() => {});
  await shot('11-shelf');
  await axe('Shelf');
  await page.goto(BASE + '#/inventory');
  const invTotal = await page.locator('[data-testid=brick-count]').innerText();
  check('Inventory unchanged after designing (358 pieces)', /^358\b/.test(invTotal.trim()), invTotal.replace(/\n/g, ' '));

};

// separate browser sessions, so they can run at the same time
const part = (name, fn) => fn().catch((e) => check('Walkthrough completed without exceptions', false, `${name}: ${String(e).slice(0, 1500)}`));
try {
  if (process.env.QA_ONLY === 'changing') await part('changing', changing); // while working on it; the full run is the check
  else await Promise.all([part('journey', journey), part('other sizes', otherSizes), part('no WebGL', noWebGL), part('changing', changing)]);
} finally {
  const relevant = errors.filter((e) => !/favicon|DevTools|GPU stall|WebGL/i.test(e));
  const skipped = errors.filter((e) => !relevant.includes(e));
  if (skipped.length) console.log('ignored:', [...new Set(skipped)].join(' || ').slice(0, 600));
  check('No console errors', relevant.length === 0, relevant.slice(0, 5).join(' || '));
  await browser.close();
  // kill whole process trees first (on Windows the shell wrapper's children would otherwise be orphaned)
  if (process.platform === 'win32') for (const k of kids) spawnSync('taskkill', ['/pid', String(k.pid), '/T', '/F'], { stdio: 'ignore' });
  kids.forEach((k) => k.kill());
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
