import sprites from '../assets/pieces.json';
import { PARTS, PART_BY_ID } from '../engine/catalog';
import type { ColorId, PartId, Placement } from '../engine/types';
import type { ViewName } from '../engine/view';
import type { Stage } from '../stage/stage';

/**
 * Small pictures drawn once by the stage and kept: pieces missing from the sprite sheet, and one per saved version for
 * the shelf. They live in IndexedDB (localStorage is too small) and can always be drawn again, so losing them is harmless.
 */
const SPRITES = sprites.index as Record<string, number>;
const urls = new Map<string, string>();
const jobs = new Map<string, Promise<string | null>>();

const db: Promise<IDBDatabase | null> = new Promise((res) => {
  try {
    const r = indexedDB.open('kitmi-pictures', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pictures');
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  } catch { res(null); } // private mode
});
async function store<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const d = await db;
  if (!d) return undefined;
  return new Promise((res) => { try { const r = f(d.transaction('pictures', mode).objectStore('pictures')); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); } catch { res(undefined); } });
}

// one small off-screen stage, shared, and closed again after an idle minute (starting it is the slow part)
let bench: { size: string; stage: Stage } | null = null;
let idle = 0;
let line: Promise<unknown> = Promise.resolve();
const closeBench = () => { bench?.stage.dispose(); bench = null; };
async function draw(w: number, h: number, quality: { samples: number; shadow: number }, setup: (s: Stage) => boolean | void): Promise<Blob | null> {
  const run = line.then(async () => {
    // only when the page has nothing better to do, so clicking around stays quick
    await new Promise<void>((r) => { if ('requestIdleCallback' in window) requestIdleCallback(() => r(), { timeout: 700 }); else setTimeout(r, 0); });
    clearTimeout(idle);
    try {
      const { Stage } = await import('../stage/stage');
      if (bench?.size !== `${w}x${h}`) { closeBench(); bench = { size: `${w}x${h}`, stage: new Stage(document.createElement('div'), { manual: true, interactive: false, dpr: 1, shadow: quality.shadow, size: [w, h] }) }; }
      if (setup(bench.stage) === false) return null;
      return await bench.stage.still(quality.samples);
    } catch { return null; } // no WebGL
    finally { idle = window.setTimeout(closeBench, 60_000); }
  });
  line = run;
  return run;
}

/** Fade the faint outer shadow (it would end in a straight edge) and cut the empty space around the build. */
async function trim(blob: Blob): Promise<Blob | null> {
  const img = await createImageBitmap(blob), w = img.width, h = img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, w, h), a = px.data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4 + 3, v = Math.max(0, (a[i] - 26) * (255 / 229));
    a[i] = v;
    if (v > 14) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 <= x0 || y1 <= y0) return blob;
  g.putImageData(px, 0, 0);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d')!.drawImage(c, -x0, -y0);
  return new Promise((res) => o.toBlob(res, 'image/webp', 0.86));
}

function picture(key: string, make: (() => Promise<Blob | null>) | null): Promise<string | null> {
  const hit = urls.get(key);
  if (hit) return Promise.resolve(hit);
  const going = jobs.get(key);
  if (going) return going;
  const job = (async () => {
    let blob = (await store<Blob | undefined>('readonly', (s) => s.get(key))) ?? null;
    if (!blob && make) { blob = await make(); if (blob) { const b = blob; void store('readwrite', (s) => s.put(b, key)); } }
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    urls.set(key, url);
    return url;
  })().finally(() => jobs.delete(key));
  jobs.set(key, job);
  return job;
}

export const pieceKey = (part: PartId, color: ColorId) => `${part}|${color}`;
export const pieceNow = (key: string) => urls.get(`piece:${key}`) ?? null;

export function piecePicture(part: PartId, color: ColorId): Promise<string | null> {
  const def = PART_BY_ID[part];
  if (!def) return Promise.resolve(null); // imported part the engine does not know
  return picture(`piece:${pieceKey(part, color)}`, () => draw(112, 112, { samples: 6, shadow: 256 }, (s) => {
    // an element that only comes with a special part (window glass, a tyre) is drawn from its parent's model
    const parent = def.look === 'extra' ? PARTS.find((p) => p.extras?.some((e) => e.part === part)) : undefined;
    const d = parent ?? def;
    const p: Placement = { uid: 'piece', part: d.id, color, color2: color, x: 0, y: 0, z: 0, w: d.w, d: d.d, rot: 0, facing: d.kind === 'slope' || d.kind === 'detail' ? 'S' : undefined, feature: '', step: 1, source: 'purchase' };
    s.setGround(false);
    s.frame({ cx: 0.5, cy: 0.5, fill: 0.96 }, true);
    s.load([p], { view: 'three-quarter', only: parent ? 1 + parent.extras!.findIndex((e) => e.part === part) : 0 });
  }));
}

/** Draw the pieces of a new build ahead of time, so opening a drawer never waits for the picture stage to start. */
export function warmPieces(pieces: { part: PartId; color: ColorId }[]): () => void {
  let live = true;
  const t = window.setTimeout(() => { void (async () => { for (const p of pieces) { if (!live) return; if (!(pieceKey(p.part, p.color) in SPRITES)) await piecePicture(p.part, p.color); } })(); }, 2600);
  return () => { live = false; clearTimeout(t); };
}

/** The picture of a saved version. Without `placements` it only looks for one drawn earlier. */
export function versionPicture(versionId: string, placements?: () => { placements: Placement[]; view: ViewName }): Promise<string | null> {
  // the model is built inside the queue, one at a time, so a full shelf does not freeze the page
  return picture(`version:${versionId}`, placements ? async () => {
    const raw = await draw(720, 620, { samples: 24, shadow: 1024 }, (s) => {
      const m = placements();
      if (!m.placements.length) return false;
      s.setGround(true);
      s.frame({ cx: 0.5, cy: 0.5, fill: 0.92 }, true);
      s.load(m.placements, { view: m.view });
    });
    return raw && trim(raw);
  } : null);
}

export function forgetPictures(versionIds: string[]) {
  for (const id of versionIds) {
    const k = `version:${id}`, u = urls.get(k);
    if (u) { URL.revokeObjectURL(u); urls.delete(k); }
    void store('readwrite', (s) => s.delete(k));
  }
}
