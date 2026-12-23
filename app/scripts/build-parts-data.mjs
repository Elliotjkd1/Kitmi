// Rebuilds src/engine/parts-data.json: which part/colour pairs were really made, when they were last seen in an official
// set, their element number, and the dated Pick a Brick prices kept in examples/willowbank. Nothing is downloaded here:
// 1. get elements, sets, inventories and inventory_parts (.csv.gz) from https://rebrickable.com/downloads/ and unpack them
// 2. node scripts/build-parts-data.mjs <folder with the four CSV files> <date of the download, YYYY-MM-DD>
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const [dir, asOf] = process.argv.slice(2);
if (!dir || !/^\d{4}-\d\d-\d\d$/.test(asOf ?? '')) { console.error('Usage: node scripts/build-parts-data.mjs <csv folder> <YYYY-MM-DD>'); process.exit(1); }
const src = readFileSync(new URL('../src/engine/catalog.ts', import.meta.url), 'utf8');
const ids = [...new Set([...src.matchAll(/^ {2}\{ id: '(\w+)', name/gm)].map((m) => m[1]))];
const colors = [...src.matchAll(/^ {2}\{ id: (\d+), name: .*blId/gm)].map((m) => Number(m[1]));
// where our number differs from Rebrickable's
const RB = { 3040: '3040b', '3626cp01': '3626cpr0001' }, RB_COLOR = { 330: 326 };
const wantPart = new Map(ids.map((id) => [RB[id] ?? id, id])), wantColor = new Map(colors.map((c) => [String(RB_COLOR[c] ?? c), c]));

/** CSV line to fields (quotes only matter in names, which are not read here). */
const rows = async (name, each) => { let head; for await (const line of createInterface({ input: createReadStream(`${dir}/${name}.csv`) })) { const f = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, '')); if (!head) head = f; else each(Object.fromEntries(head.map((h, i) => [h, f[i]]))); } };

const year = new Map(), setOf = new Map(), out = Object.fromEntries(ids.map((id) => [id, {}]));
await rows('sets', (r) => year.set(r.set_num, Number(r.year)));
await rows('inventories', (r) => setOf.set(r.id, r.set_num));
await rows('inventory_parts', (r) => {
  const id = wantPart.get(r.part_num), c = wantColor.get(r.color_id), y = year.get(setOf.get(r.inventory_id));
  if (!id || c === undefined || !y) return;
  const e = (out[id][c] ??= [0, 0, 0]); e[0] = Math.max(e[0], y);
});
await rows('elements', (r) => { const e = out[wantPart.get(r.part_num)]?.[wantColor.get(r.color_id)]; if (e) e[1] = Math.max(e[1], Number(r.element_id)); });
const snap = readFileSync(new URL('../../examples/willowbank/reference/Willowbank-Inventory.csv', import.meta.url), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
let priced = 0;
for (const f of snap) {
  if (f[3] !== 'US Pick a Brick') continue;
  const id = wantPart.get(f[18]), c = wantColor.get(String(f[17])), e = out[id]?.[c];
  if (e) { e[1] = Number(f[4]); e[2] = Number(f[5]); priced++; }
}
for (const id of ids) for (const [c, e] of Object.entries(out[id])) while (e.length > 1 && !e.at(-1)) e.pop();
const empty = ids.filter((id) => !Object.keys(out[id]).length);
writeFileSync(new URL('../src/engine/parts-data.json', import.meta.url), `{\n"asOf": "${asOf}",\n"pricedAt": "2026-12-21",\n"parts": {\n${ids.map((id) => `${JSON.stringify(id)}: ${JSON.stringify(out[id])}`).join(',\n')}\n}\n}\n`);
console.log(`${ids.length} parts, ${Object.values(out).reduce((n, o) => n + Object.keys(o).length, 0)} part/colour pairs, ${priced} dated prices. No record for: ${empty.join(', ') || 'none'}`);
