import { PART_BY_ID, partName } from '../engine/catalog';
import type { DesignResult } from '../engine/generate';
import { DEFAULT_PRICING, buildBom, type Quote } from '../engine/pricing';
import type { InventoryMode, Placement } from '../engine/types';
import type { Project } from '../state/store';
import { cmH, money } from './util';

/** Facts about a built design, read the same way by every screen. */
export type Product = 'kit' | 'missing' | 'digital';
export const PRODUCT_NAME: Record<string, string> = { kit: 'All the bricks', missing: 'Missing pieces', digital: 'Just the plan' };
export const MODES: { id: InventoryMode; label: string }[] = [{ id: 'market', label: 'All new' }, { id: 'hybrid', label: 'Mine + new' }, { id: 'owned', label: 'Only mine' }];

export const toBuy = (r: DesignResult) => r.quotes.missing.pieces;
export const have = (r: DesignResult) => (r.intent.mode === 'market' ? 0 : r.pieces - toBuy(r));
export const factsLine = (r: DesignResult) => `${r.pieces} pieces, ${r.steps.length} steps, ${Math.round(Number(cmH(r.dims.hUnits)))} cm tall`;
export const defaultProduct = (r: DesignResult): Product => (r.intent.mode === 'market' ? 'kit' : toBuy(r) ? 'missing' : 'digital');

const FIX = 'Repair the connection: join every separate part to the main model with overlapping bricks or one shared base, keeping the design the same.';
/** Something that must be fixed before this can be ordered, with the request that fixes it. */
export function blocker(r: DesignResult): { title: string; text: string; action: string; request: string } | null {
  const v = r.validation, max = r.intent.maxPieces;
  if (v.componentCount > 1 || v.floatingCount > 0) {
    const n = v.componentCount > 1 ? v.componentCount - 1 : v.floatingCount;
    return { title: n === 1 ? 'One part is not attached yet' : `${n} parts are not attached yet`, text: n === 1 ? 'It would come off when you lift the build.' : 'They would come off when you lift the build.', action: 'Fix the connection', request: FIX };
  }
  if (max && r.pieces > max) return { title: `${r.pieces} pieces is over your limit of ${max}`, text: 'Kitmi can trim hidden filler and keep the parts that matter.', action: `Trim to ${max} pieces`, request: `Trim this to ${max} pieces or fewer: remove hidden filler and repeated area first and keep every must-see feature.` };
  return null;
}

const STACK = ['var(--peri-600)', 'var(--peri-500)', 'var(--peri-400)', 'var(--peri-300)', 'var(--peri-200)'];
export interface CostRow { label: string; amount: number; color: string }
/** Where the money goes. The rows add up to the price. */
export function costRows(q: Quote): CostRow[] {
  if (q.product === 'digital') return [{ label: 'Building plan and parts list', amount: q.price, color: 'var(--butter-300)' }];
  const rows: [string, number][] = [['Pieces', q.partsCost], ['Supplier sorting and packing (assumed)', q.labor], [q.instructions ? 'Box and printed plan' : 'Box and bags', q.packaging + q.instructions]];
  if (q.inbound > 0) rows.push(['Shipping from sellers', q.inbound]);
  rows.push(['Shipping to you', q.shipping], ['Spare-piece fund', q.replacement], ['Running Kitmi, profit and card fees', q.price - q.cogs]);
  return rows.map(([label, amount], i) => ({ label, amount, color: i === rows.length - 1 ? 'var(--butter-300)' : STACK[i % 5] }));
}
export const getItNote = (r: DesignResult) => (r.intent.mode === 'market' ? `Full kit ${money(r.quotes.kit.price)}` : toBuy(r) ? `Missing pieces ${money(r.quotes.missing.price)}` : 'You have every piece');

/** The placement that holds a listed element, also when it only comes with a bigger part (window glass, a tyre). */
export const findPiece = (ps: Placement[], part: string, color: number) => ps.find((p) => p.part === part && p.color === color) ?? ps.find((p) => PART_BY_ID[p.part]?.extras?.some((e) => e.part === part));
export function specialParts(r: DesignResult): string {
  const m = new Map<string, number>();
  for (const p of r.placements) if (PART_BY_ID[p.part]?.kind === 'detail' || p.part === '3062b' || p.part === '98283') m.set(partName(p.part), (m.get(partName(p.part)) ?? 0) + 1);
  return [...m].map(([k, n]) => `${n}× ${k}`).join(', ');
}
/** Every element a step adds, counted like the parts list: with the panes, tyres and heads that come with a bigger part. */
export const stepPieces = (ps: Placement[]) => buildBom(ps, DEFAULT_PRICING).map(({ part, color, qty }) => ({ part, color, qty })).sort((a, b) => b.qty - a.qty);

/**
 * Which model designed the open version, from the note saved with its answer. A restored version or a changed setting
 * keeps its script, so the credit belongs to the first version with that script (its reply was saved the same moment).
 */
export function designedBy(p: Project): string | null {
  const now = p.versions[p.versions.length - 1], same = now && JSON.stringify(now.intent.script.ops);
  const first = now && p.versions.find((v) => JSON.stringify(v.intent.script.ops) === same);
  const reply = first ? p.chat.findIndex((c) => c.role === 'assistant' && Math.abs(c.at - first.at) < 1000 && c.details?.some((d) => d.startsWith('Designed by '))) : -1;
  for (let i = reply < 0 ? p.chat.length - 1 : reply; i >= 0; i--) for (const d of p.chat[i].details ?? []) { const m = /^Designed by (.+?)\.?$/.exec(d); if (m) return m[1]; }
  return null;
}
