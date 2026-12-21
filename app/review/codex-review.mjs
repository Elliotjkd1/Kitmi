// Review step of the loop: Codex (your configured model, read-only sandbox) looks at this round's designs, screenshots
// and the code, and returns prioritised changes as JSON. Uses your ChatGPT plan's Codex allowance.
// node review/codex-review.mjs ROUND
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const round = process.argv[2] ?? '1';
const repo = resolve(new URL('../..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const dir = join(repo, 'docs', 'review', `round${round}`);
const designs = JSON.parse(readFileSync(join(dir, 'designs.json'), 'utf8'));
const images = designs.flatMap((d) => [join(dir, `${d.slug}.png`)]).filter(existsSync);
if (existsSync(join(dir, `${designs[0]?.slug}-page.png`))) images.push(join(dir, `${designs[0].slug}-page.png`));
const schema = {
  type: 'object', additionalProperties: false, required: ['overall', 'scores', 'changes', 'nextPrompts'],
  properties: {
    overall: { type: 'string' },
    scores: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['prompt', 'recognisable', 'charm', 'detail', 'buildable', 'notes'],
      properties: { prompt: { type: 'string' }, recognisable: { type: 'integer' }, charm: { type: 'integer' }, detail: { type: 'integer' }, buildable: { type: 'integer' }, notes: { type: 'string' } } } },
    changes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['priority', 'area', 'files', 'change', 'why'],
      properties: { priority: { type: 'integer' }, area: { type: 'string', enum: ['designer-prompt', 'engine', 'parts-catalogue', 'validation', 'ui', 'branding', 'pricing', 'other'] }, files: { type: 'array', items: { type: 'string' } }, change: { type: 'string' }, why: { type: 'string' } } } },
    nextPrompts: { type: 'array', items: { type: 'string' } },
  },
};
const prompt = `You are the review agent for Kitmi (repo in the current directory; read CLAUDE.md, app/src/engine/designer.ts, script.ts, details.ts, catalog.ts, generate.ts, and app/src/pages/Studio.tsx as needed). Kitmi turns a customer's sentence into a buildable model of real, purchasable LEGO®-compatible parts; a language model writes a build script and the deterministic engine builds and checks it. Another agent implements your recommendations.

This is review round ${round}. Attached images: one 3D render per design (same order as below), then a full studio page screenshot. Design results (prompt, title, plan, metrics, problems found by the engine):
${JSON.stringify(designs, null, 1).slice(0, 60000)}

Goals, in priority order:
1. Every prompt yields a design that is instantly recognisable, cute and charming, detailed (depth, material contrast, real windows/doors/details), with design quality over size.
2. Only real parts a customer can buy (check catalog.ts part ids/colours); everything connected and buildable.
3. The website feels appealing and interactive to a LEGO buyer (looks, logo, flow), but this is secondary.

Score each design 1-5 on recognisable, charm, detail, buildable. Then list up to 8 concrete changes, most impactful first: name the files, say exactly what to change (prompt wording, new ops or parts with real part numbers, engine fixes, UI), and why, based on what you see. Prefer changes that improve designs for ANY prompt over fixes for one subject. Suggest 3 new test prompts that would expose weaknesses. Do not modify files. Be concrete and brief.`;
const tmp = mkdtempSync(join(tmpdir(), 'kitmi-review-'));
writeFileSync(join(tmp, 'schema.json'), JSON.stringify(schema));
const out = join(dir, 'review.json');
const args = ['exec', '--sandbox', 'read-only', '--skip-git-repo-check', '--ephemeral', '--color', 'never', '-C', repo, '--output-schema', join(tmp, 'schema.json'), '-o', out, ...images.flatMap((i) => ['-i', i]), '-'];
const r = spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024, timeout: 1_200_000 });
if (r.status !== 0 || !existsSync(out)) { console.error('codex review failed', r.status, (r.stderr || '').slice(-2000)); process.exit(1); }
console.log(readFileSync(out, 'utf8'));
