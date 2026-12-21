// Live design round for the review loop: each prompt goes to the configured designer (KW_AI_PROVIDER in .env.local)
// with the same one-revision flow as the Studio. Uses the designer's account. Run: npm run review:design -- (ROUND env)
import { it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { loadEnv } from 'vite';
import { callModel, readAiConfig } from '../server/providers';
import { DESIGN_SCHEMA, buildDesignerMessage, buildDesignerPrompt, critique, preferRevision, responseToIntent } from '../src/engine/designer';
import { generateDesign, type DesignResult } from '../src/engine/generate';
import { DEFAULT_PRICING } from '../src/engine/pricing';
import { emptyInventory } from '../src/engine/inventory';
import { PART_BY_ID } from '../src/engine/catalog';

const round = process.env.ROUND ?? '1';
const OUT = `../docs/review/round${round}/`;
// The review loop judges the main model only: never fall back, so a usage limit stops the round.
const cfg = { ...readAiConfig(loadEnv('development', process.cwd(), '')), fallback: undefined };
const prompts: string[] = JSON.parse(readFileSync('review/prompts.json', 'utf8'));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/-$/, '');
export const metrics = (r: DesignResult) => ({
  pieces: r.pieces, kit: r.quotes.kit.price, partsCost: r.quotes.kit.partsCost, dims: r.dims, connected: r.validation.connected,
  components: r.validation.componentCount, stability: r.validation.stabilityEstimate,
  detailParts: r.placements.filter((p) => PART_BY_ID[p.part]?.kind === 'detail').map((p) => PART_BY_ID[p.part].name),
  looseRemoved: r.script.loosePartsRemoved, problems: critique(r), messages: r.messages.slice(0, 6),
});

it('design round', async () => {
  mkdirSync(OUT, { recursive: true });
  const sys = buildDesignerPrompt();
  const index: unknown[] = [];
  for (const text of prompts) {
    const t0 = Date.now();
    let entry: Record<string, unknown> = { prompt: text, slug: slug(text) };
    try {
      const a = await callModel(cfg, sys, buildDesignerMessage(text, null, null), DESIGN_SCHEMA as never);
      const first = responseToIntent(a.json, null);
      if (!first.intent) { entry.reply = first.reply; index.push(entry); continue; }
      let r = generateDesign(first.intent, emptyInventory(), DEFAULT_PRICING), answer = a.json, revised = false;
      const problems = critique(r);
      if (problems.length) {
        const b = await callModel(cfg, sys, buildDesignerMessage(text, first.intent, null, `Your script:\n${JSON.stringify(first.intent.script.ops)}\n\nProblems:\n- ${problems.join('\n- ')}`), DESIGN_SCHEMA as never);
        const second = responseToIntent(b.json, first.intent);
        if (second.intent) { const r2 = generateDesign(second.intent, emptyInventory(), DEFAULT_PRICING); if (preferRevision(r, r2)) { r = r2; answer = b.json; revised = true; } }
      }
      writeFileSync(`${OUT}${slug(text)}.answer.json`, JSON.stringify(answer, null, 1));
      const ans = answer as { title?: string; summary?: string; plan?: unknown };
      entry = { ...entry, seconds: Math.round((Date.now() - t0) / 1000), revised, title: ans.title, summary: ans.summary, plan: ans.plan, metrics: metrics(r) };
    } catch (e) { entry.error = String(e).slice(0, 300); if (/limit|quota|429|credits/i.test(String(e))) { index.push(entry); break; } }
    index.push(entry);
  }
  writeFileSync(`${OUT}designs.json`, JSON.stringify(index, null, 1));
});
