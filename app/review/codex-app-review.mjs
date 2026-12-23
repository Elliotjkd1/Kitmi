// Full review of the app by ChatGPT (Codex, read-only sandbox): one pass over the code, one over the screens, side by
// side. Uses your ChatGPT plan's Codex allowance (2 requests). It only reports; nothing is changed.
// node review/codex-app-review.mjs OUT_DIR BASE_COMMIT screenshot.png ...
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const [outDir, base, ...shots] = process.argv.slice(2);
if (!outDir || !base) { console.error('usage: node review/codex-app-review.mjs OUT_DIR BASE_COMMIT screenshot.png ...'); process.exit(2); }
const repo = fileURLToPath(new URL('../..', import.meta.url)), out = resolve(outDir), tmp = mkdtempSync(join(tmpdir(), 'kitmi-review-'));
mkdirSync(out, { recursive: true });
const schema = { type: 'object', additionalProperties: false, required: ['overall', 'findings'], properties: { overall: { type: 'string' }, findings: { type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['severity', 'where', 'problem', 'howItFails', 'fix'],
  properties: { severity: { type: 'string', enum: ['critical', 'important', 'minor'] }, where: { type: 'string' }, problem: { type: 'string' }, howItFails: { type: 'string' }, fix: { type: 'string' } } } } } };
writeFileSync(join(tmp, 'schema.json'), JSON.stringify(schema));
const about = `You are an independent reviewer of Kitmi (this repository). Read CLAUDE.md first; its hard rules are requirements. Kitmi is a local prototype: one sentence becomes a brick model with a parts list, price, steps and a simulated order. The interface was just redesigned (redesign/IMPLEMENTATION_HANDOFF.md, "Do not lose" and "Done when"), and after that three things changed: a change request has its own "Making your changes" screen, the shelf shows builds being built or changed, and a designer that hangs can be stopped (which also ends its process).
Do not change files. Do not open .env.local. Do not start servers. Report only problems you can point to, with a concrete way each one fails for a person using the app; no style preferences, no praise, at most 12, most serious first. critical = loses data or breaks the main path; important = a person will notice it is wrong; minor = the rest.`;
const passes = {
  code: { images: [], ask: `Review the CODE: everything that differs from commit ${base} in app/src, app/server and app/scripts (git diff ${base} -- app/src app/server app/scripts, plus untracked files). Look for real bugs: stuck or lost states, races between a running design and what the person does meanwhile (open another build, rename, delete, change bricks or prices, reload, stop at any moment), leaks, saved-data problems, wrong counts or prices shown, keyboard and screen-reader problems, checks in app/scripts/smoke.mjs that would pass although the feature is broken.` },
  screens: { images: shots, ask: `Review the SCREENS in the attached screenshots (in order: ${shots.map((s) => s.replace(/^.*[\\/]/, '')).join(', ')}). Files starting with N-d are desktop and N-p phone; names with "after" show designs made by a real model, the others use a fixed test design, so do not judge the mock cottage. Look for overlaps, cut-off or unreadable text, unclear wording, misleading claims (see the hard rules), missing feedback, anything a first-time customer would misread. Read the component source where you need to confirm.` },
};
const one = ([name, { images, ask }]) => new Promise((done) => {
  const file = join(out, `${name}.json`);
  const args = ['exec', '--sandbox', 'read-only', '--ephemeral', '--color', 'never', '-C', repo.replace(/[\\/]$/, ''), '--output-schema', join(tmp, 'schema.json'), '-o', file, ...images.flatMap((i) => ['-i', resolve(i)]), '-'];
  const c = spawn('codex', args, { shell: process.platform === 'win32', windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; c.stderr.on('data', (d) => { err = (err + d).slice(-3000); });
  c.on('close', (code) => { try { const r = JSON.parse(readFileSync(file, 'utf8')); console.log(`${name}: ${r.findings.length} findings`); done(true); } catch { console.error(`${name} failed (exit ${code})`, err.slice(-1500)); done(false); } });
  c.stdin.end(`${about}\n\n${ask}`);
});
const ok = await Promise.all(Object.entries(passes).map(one));
rmSync(tmp, { recursive: true, force: true });
process.exit(ok.every(Boolean) ? 0 : 1);
