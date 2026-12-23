import { COLOR_BY_ID, PART_BY_ID } from './catalog';
import type { DesignResult } from './generate';
import { isFlatPicture } from './script';
import { studCells } from './validate';

/**
 * The house standard: a design should hold up next to a boxed set on a shop shelf. These are plain measurements of what
 * a buyer would call "just blocks". Six of the eight saved example designs pass; the two
 * plainest do not.
 */
export interface Quality {
  kinds: number; // different part shapes
  shaped: number; // different parts that are not plain bricks, plates or tiles
  plain: number; // share of the pieces that are plain bricks and plates
  flat: { cells: number; feature: string }; // biggest one-colour wall with nothing on it, in stud faces
  mismatch: number; // flat pictures: share of the drawing the pieces do not follow
  missing: string[]; // landmarks no part is labelled with
}

const STOP = new Set(['the', 'and', 'with', 'for', 'its', 'two', 'three', 'four', 'big', 'small', 'large', 'long', 'short', 'pair', 'from', 'into', 'over', 'very', 'each']);
/** Every singular a word could have, so "two eyes" matches "left eye", "leaves" matches "leaf" and "waves" matches "wave". */
const forms = (w: string) => [w, w.replace(/([^s])s$/, '$1'), w.replace(/es$/, ''), w.replace(/ves$/, 'f'), w.replace(/ies$/, 'y')];
const words = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));

export function measure(r: DesignResult): Quality {
  const ps = r.placements, kinds = new Set(ps.map((p) => p.part));
  const isPlain = (part: string) => { const d = PART_BY_ID[part]; return d.kind === 'plate' || (d.kind === 'brick' && part !== '98283' && part !== '3062b'); };
  const visible = ps.filter((p) => p.feature !== 'base');
  // walls: the south and east faces of plain bricks with nothing in front, joined when they touch in the same plane and colour
  const at = new Map<string, { color: number; feature: string; ok: boolean }>();
  for (const p of ps) for (let i = 0; i < p.w; i++) for (let j = 0; j < p.d; j++) at.set(`${p.x + i},${p.y},${p.z + j}`, { color: p.color, feature: p.feature, ok: PART_BY_ID[p.part].kind === 'brick' && isPlain(p.part) });
  // the air around the build: a wall nobody can see (inside a closed room) is not judged
  const X = r.dims.w + 2, Z = r.dims.d + 2, Y = Math.max(0, ...ps.map((p) => p.y)) + 3, air = new Uint8Array(X * Y * Z), queue = [0];
  for (const k of at.keys()) { const [x, y, z] = k.split(',').map(Number); air[(y * Z + z + 1) * X + x + 1] = 2; }
  for (const p of ps) { const d = PART_BY_ID[p.part]; if (d.kind === 'detail') for (let l = 1; l < Math.ceil((d.hp ?? 3) / 3); l++) for (let i = 0; i < p.w; i++) for (let j = 0; j < p.d; j++) air[((p.y + l) * Z + p.z + j + 1) * X + p.x + i + 1] = 2; }
  air[0] = 1;
  while (queue.length) {
    const q = queue.pop()!, x = q % X, z = Math.floor(q / X) % Z, y = Math.floor(q / (X * Z));
    for (const [n, ok] of [[q - 1, x > 0], [q + 1, x < X - 1], [q - X, z > 0], [q + X, z < Z - 1], [q - X * Z, y > 0], [q + X * Z, y < Y - 1]] as [number, boolean][]) if (ok && !air[n]) { air[n] = 1; queue.push(n); }
  }
  const open = (x: number, y: number, z: number) => air[(y * Z + z + 1) * X + x + 1] === 1;
  let flat = { cells: 0, feature: '' };
  for (const [dx, dz] of [[0, 1], [1, 0]]) {
    const face = new Set([...at].filter(([k, c]) => { const [x, y, z] = k.split(',').map(Number); return c.ok && open(x + dx, y, z + dz); }).map(([k]) => k));
    while (face.size) {
      const first = face.values().next().value as string, stack = [first], color = at.get(first)!.color, seen = new Map<string, number>(); face.delete(first);
      let n = 0;
      while (stack.length) {
        const k = stack.pop()!, [x, y, z] = k.split(',').map(Number); n++;
        const f = at.get(k)!.feature; seen.set(f, (seen.get(f) ?? 0) + 1);
        for (const m of [`${x + dz},${y},${z + dx}`, `${x - dz},${y},${z - dx}`, `${x},${y + 1},${z}`, `${x},${y - 1},${z}`]) if (face.has(m) && at.get(m)!.color === color) { face.delete(m); stack.push(m); }
      }
      if (n > flat.cells) flat = { cells: n, feature: [...seen].sort((a, b) => b[1] - a[1])[0][0] };
    }
  }
  const labels = new Set(r.intent.script.ops.flatMap((o) => words(o.label ?? '').flatMap(forms)));
  return {
    kinds: kinds.size,
    shaped: [...kinds].filter((k) => { const d = PART_BY_ID[k]; return d.kind === 'detail' || d.kind === 'slope' || k === '98283' || k === '3062b'; }).length,
    plain: visible.length ? visible.filter((p) => isPlain(p.part)).length / visible.length : 0,
    flat, mismatch: r.script.reliefMismatch ?? 0,
    missing: (r.intent.script.plan?.landmarks ?? []).filter((l) => { const w = words(l); return w.length > 0 && !w.some((x) => forms(x).some((y) => labels.has(y))); }),
  };
}

/** What falls short of the standard, phrased for the designer. */
export function qualityReport(r: DesignResult): string[] {
  const n = r.pieces, q = measure(r), out: string[] = [];
  if (n < 40) return out;
  const relief = isFlatPicture(r.intent.script), owned = r.intent.mode === 'owned'; // owned: the person's own bricks set the variety
  if (r.intent.script.plan?.kind === 'emblem' && !relief) out.push('An emblem, logo, crest or sign must be a flat picture made with relief ops (see EMBLEMS), not a standing statue of blocks.');
  const needed = n < 100 ? 2 : n < 250 ? 3 : 4;
  if (!owned && q.shaped < needed) out.push(`Too plain for a boxed set: only ${q.shaped} kind(s) of shaped or special part in ${n} pieces. Use at least ${needed + 1}, where the form asks for them (curves, slopes, wedges, arches, round parts, cones, grilles).`);
  if (!owned && !relief && n >= 100 && q.plain > 0.94) out.push(`${Math.round(q.plain * 100)}% of the pieces are plain bricks and plates. Shape the outline with curved slopes, slopes, arches and round parts, and add surface detail, until it no longer reads as stacked blocks.`);
  if (!relief && q.flat.cells > 110) out.push(`"${q.flat.feature}" has an empty one-colour wall of ${q.flat.cells} brick faces. Break it up: a recess, a trim course, masonry, a window, a sign, a colour change or a second layer in front of it.`);
  if (q.mismatch > 0.14) out.push(`${Math.round(q.mismatch * 100)}% of the drawing is lost because shapes are too thin or too jagged for studs. Draw them at least 2 studs wide, with long straight edges (slopes of 1:1, 1:2, 1:3 or 1:4 fit real wedge plates), and leave out points closer than 1 stud.`);
  if (relief) {
    const size = Math.max(r.dims.w, r.dims.d);
    if (size < 22) out.push(`The picture is only ${size} studs across, too small to draw a recognizable subject. Make it 28 to 44 studs.`);
    const shapes = r.intent.script.ops.filter((o) => o.op === 'relief').length;
    if (shapes < 8) out.push(`Only ${shapes} shapes draw the whole picture. A recognizable emblem needs its inner drawing too: separate feathers, brow, eye, beak, folds, border, with raised layers.`);
  }
  if (q.missing.length) out.push(`You planned these landmarks but no op builds them: ${q.missing.map((m) => `"${m}"`).join(', ')}. Build each one and use its words in the op labels.`);
  return out;
}

const LETTERS = 'WKRBYGOTPLNDSEUVCAMHIJQXZ';
/** The build as letters, one per stud, so a designer that cannot see pictures can check its own work. */
export function letterMap(r: DesignResult): string {
  const relief = isFlatPicture(r.intent.script);
  const names = new Map<number, string>();
  const letter = (c: number) => { let l = names.get(c); if (!l) { l = LETTERS[names.size % LETTERS.length]; names.set(c, l); } return l; };
  const draw = (title: string, W: number, H: number, pick: (p: (typeof r.placements)[number]) => { cells: [number, number][]; depth: number }) => {
    if (W > 64 || H > 64) return '';
    const top = Array.from({ length: H }, () => Array<{ d: number; c: number } | null>(W).fill(null));
    for (const p of r.placements) { const { cells, depth } = pick(p); for (const [a, b] of cells) if (top[b]?.[a] !== undefined && (top[b][a]?.d ?? -1) < depth) top[b][a] = { d: depth, c: p.color }; }
    return `${title}\n${top.map((row) => row.map((v) => (v ? letter(v.c) : '.')).join('')).join('\n')}`;
  };
  const span = (a: number, n: number) => Array.from({ length: n }, (_, i) => a + i);
  const layers = (p: (typeof r.placements)[number]) => Math.max(1, Math.ceil((PART_BY_ID[p.part].kind === 'detail' ? PART_BY_ID[p.part].hp ?? 3 : 3) / 3));
  const maps = relief
    ? [draw('Seen from above (top row = north = top of the picture):', r.dims.w, r.dims.d, (p) => ({ cells: PART_BY_ID[p.part].outline ? studCells({ ...p, flat: true }).concat(PART_BY_ID[p.part].topStuds ? [] : [[p.x, p.z]]) : span(p.x, p.w).flatMap((x) => span(p.z, p.d).map((z): [number, number] => [x, z])), depth: p.y }))]
    : [draw('Seen from the front (south):', r.dims.w, r.dims.h, (p) => ({ cells: span(p.x, p.w).flatMap((x) => span(p.y, layers(p)).map((y): [number, number] => [x, r.dims.h - 1 - y])), depth: p.z + p.d })),
      draw('Seen from the east side (left = south):', r.dims.d, r.dims.h, (p) => ({ cells: span(p.z, p.d).flatMap((z) => span(p.y, layers(p)).map((y): [number, number] => [r.dims.d - 1 - z, r.dims.h - 1 - y])), depth: p.x + p.w }))];
  const text = maps.filter(Boolean).join('\n\n');
  return text ? `${text}\nLetters: ${[...names].map(([c, l]) => `${l} = ${COLOR_BY_ID[c].name}`).join(', ')}; . = empty` : '';
}
