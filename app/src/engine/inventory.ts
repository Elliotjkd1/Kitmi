import type { ColorId, Inventory, InventoryLine, InventorySetEntry, PartId } from './types';
import { COLORS, PART_BY_ID } from './catalog';
import type { Stock } from './decompose';
import { stockKey } from './decompose';

export const emptyInventory = (): Inventory => ({ sets: [], loose: [], adjustments: [] });

/** Effective owned stock = Σ(set lines × copies) + loose + adjustments, clamped at 0. */
export function effectiveStock(inv: Inventory): Stock {
  const s: Stock = new Map();
  const add = (l: InventoryLine, mult = 1) => s.set(stockKey(l.part, l.color), (s.get(stockKey(l.part, l.color)) ?? 0) + l.qty * mult);
  for (const set of inv.sets) for (const l of set.lines) add(l, Math.max(0, Math.floor(set.copies)));
  for (const l of inv.loose) add(l);
  for (const l of inv.adjustments) add(l);
  for (const [k, v] of s) if (v <= 0) s.delete(k);
  return s;
}

export function stockLines(s: Stock): InventoryLine[] {
  return [...s].map(([k, qty]) => { const [part, color] = k.split('|'); return { part, color: Number(color), qty }; })
    .sort((a, b) => a.part.localeCompare(b.part) || a.color - b.color);
}

export const totalPieces = (s: Stock) => [...s.values()].reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------ import / export

export interface ImportResult { lines: InventoryLine[]; skipped: string[] }

const BL_TO_LDRAW = new Map(COLORS.filter((c) => c.blId !== undefined).map((c) => [c.blId!, c.id]));

/** Accepts CSV with headers like "Part,Color,Quantity" (Rebrickable export) or "part,color,qty". Colors as LDraw/Rebrickable ids or names. */
export function importCsv(text: string): ImportResult {
  const rows = text.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const skipped: string[] = [];
  if (!rows.length) return { lines: [], skipped: ['empty file'] };
  const header = rows[0].toLowerCase().split(',').map((h) => h.trim());
  const hasHeader = header.some((h) => /part|color|colour|qty|quantity/.test(h));
  const idx = (re: RegExp, fallback: number) => { const i = header.findIndex((h) => re.test(h)); return i >= 0 ? i : fallback; };
  const pi = hasHeader ? idx(/part|design|element|item/, 0) : 0;
  const ci = hasHeader ? idx(/colou?r/, 1) : 1;
  const qi = hasHeader ? idx(/qty|quantity|count/, 2) : 2;
  const lines: InventoryLine[] = [];
  for (const row of rows.slice(hasHeader ? 1 : 0)) {
    const cols = row.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const part = cols[pi];
    const color = parseColor(cols[ci]);
    const qty = Number(cols[qi]);
    if (!part || color === undefined || !Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) { skipped.push(row); continue; }
    lines.push({ part: normalizePart(part), color, qty });
  }
  return { lines: mergeLines(lines), skipped };
}

/** BrickLink wanted-list / inventory XML (<ITEM><ITEMID/><COLOR/><MINQTY|QTY/></ITEM>), colours mapped from BrickLink ids. */
export function importBrickLinkXml(text: string): ImportResult {
  const lines: InventoryLine[] = [];
  const skipped: string[] = [];
  const items = text.match(/<ITEM>[\s\S]*?<\/ITEM>/gi) ?? [];
  for (const it of items) {
    const tag = (t: string) => it.match(new RegExp(`<${t}>([^<]*)</${t}>`, 'i'))?.[1]?.trim();
    const part = tag('ITEMID');
    const bl = Number(tag('COLOR'));
    const qty = Number(tag('MINQTY') ?? tag('QTY') ?? '1');
    const color = BL_TO_LDRAW.get(bl);
    if (!part || color === undefined || !(qty > 0)) { skipped.push(it.replace(/\s+/g, ' ').slice(0, 80)); continue; }
    lines.push({ part: normalizePart(part), color, qty });
  }
  return { lines: mergeLines(lines), skipped };
}

export function exportCsv(lines: { part: PartId; color: ColorId; qty: number }[]): string {
  return ['Part,Color,Quantity', ...lines.map((l) => `${l.part},${l.color},${l.qty}`)].join('\n');
}

export function exportBrickLinkXml(lines: { part: PartId; color: ColorId; qty: number }[]): string {
  const items = lines.map((l) => {
    const bl = COLORS.find((c) => c.id === l.color)?.blId ?? 0;
    return `  <ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>${PART_BY_ID[l.part]?.bl ?? l.part}</ITEMID><COLOR>${bl}</COLOR><MINQTY>${l.qty}</MINQTY></ITEM>`;
  });
  return `<INVENTORY>\n${items.join('\n')}\n</INVENTORY>`;
}

function parseColor(v: string | undefined): ColorId | undefined {
  if (v === undefined || v === '') return undefined;
  if (/^-?\d+$/.test(v)) return Number(v);
  const c = COLORS.find((cc) => cc.name.toLowerCase() === v.toLowerCase());
  return c?.id;
}

/** "3062" / "3062b" etc. — keep known ids, strip trailing letter variants when unknown. */
function normalizePart(p: string) {
  if (PART_BY_ID[p]) return p;
  const stripped = p.replace(/[a-z]$/i, '');
  if (PART_BY_ID[stripped]) return stripped;
  if (PART_BY_ID[`${p}b`]) return `${p}b`;
  return p;
}

export function mergeLines(lines: InventoryLine[]): InventoryLine[] {
  const m = new Map<string, InventoryLine>();
  for (const l of lines) {
    const k = stockKey(l.part, l.color);
    const e = m.get(k);
    if (e) e.qty += l.qty; else m.set(k, { ...l });
  }
  return [...m.values()];
}

// ------------------------------------------------------------------ demo collections (SAMPLE DATA)

/**
 * IMPORTANT: these are illustrative sample collections, NOT official LEGO set inventories.
 * Real set inventories should be imported from a Rebrickable / BrickLink inventory export (CSV/XML),
 * subject to those services' terms (see docs/research/legal-commercial.md).
 */
const L = (part: PartId, color: ColorId, qty: number): InventoryLine => ({ part, color, qty });

export const SAMPLE_SETS: InventorySetEntry[] = [
  {
    setNum: 'SAMPLE-STARTER', name: 'Sample starter tub (illustrative)', copies: 1, verified: false,
    lines: [
      L('3001', 4, 12), L('3001', 1, 12), L('3001', 15, 12), L('3001', 14, 8), L('3001', 2, 8), L('3001', 0, 6),
      L('3003', 4, 10), L('3003', 1, 10), L('3003', 15, 10), L('3003', 14, 8), L('3003', 2, 8), L('3003', 0, 8),
      L('3004', 4, 16), L('3004', 1, 16), L('3004', 15, 16), L('3004', 14, 12), L('3004', 2, 12), L('3004', 0, 10),
      L('3005', 4, 16), L('3005', 1, 16), L('3005', 15, 16), L('3005', 14, 12), L('3005', 2, 12), L('3005', 0, 10), L('3005', 47, 8),
      L('3010', 4, 8), L('3010', 1, 8), L('3010', 15, 8), L('3002', 15, 6), L('3002', 4, 6),
      L('3039', 4, 8), L('3039', 1, 8), L('3040', 4, 8), L('3040', 1, 8), L('3062b', 14, 6),
    ],
  },
  {
    setNum: 'SAMPLE-CASTLE', name: 'Sample grey stone collection (illustrative)', copies: 1, verified: false,
    lines: [
      L('3001', 71, 30), L('3003', 71, 30), L('3004', 71, 50), L('3005', 71, 40), L('3010', 71, 20), L('3622', 71, 20), L('3009', 71, 8),
      L('3001', 72, 10), L('3004', 72, 20), L('3005', 72, 20), L('3001', 2, 10), L('3003', 2, 8),
      L('3040', 1, 24), L('3039', 1, 16), L('3004', 70, 10), L('3005', 70, 8), L('2456', 2, 4),
    ],
  },
  {
    setNum: 'SAMPLE-TINY', name: 'Sample tiny handful (illustrative)', copies: 1, verified: false,
    lines: [L('3001', 4, 2), L('3003', 4, 3), L('3004', 15, 4), L('3005', 0, 4), L('3005', 15, 4)],
  },
];

export const SAMPLE_SET_BY_NUM = Object.fromEntries(SAMPLE_SETS.map((s) => [s.setNum, s]));
