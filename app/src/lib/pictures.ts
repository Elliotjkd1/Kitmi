import { PARTS, PART_BY_ID } from '../engine/catalog';
import type { ColorId, PartId, Placement } from '../engine/types';
import type { ViewName } from '../engine/view';
import type { Stage } from '../stage/stage';

/**
 * Small pictures drawn once by the stage and kept: pieces missing from the sprite sheet, and one per saved version for
 * the shelf. They live in IndexedDB (localStorage is too small) and can always be drawn again, so losing them is harmless.
 */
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

// one small off-screen stage, shared, and closed again after a few idle seconds
let bench: { size: string; stage: Stage } | null = null;
let idle = 0;
let line: Promise<unknown> = Promise.resolve();
const closeBench = () => { bench?.stage.dispose(); bench = null; };
async function draw(w: number, h: number, setup: (s: Stage) => void): Promise<Blob | null> {
  const run = line.then(async () => {
    await new Promise((r) => setTimeout(r, 0)); // let the page breathe between pictures
    clearTimeout(idle);
    try {
      const { Stage } = await import('../stage/stage');
      if (bench?.size !== `${w}x${h}`) { closeBench(); bench = { size: `${w}x${h}`, stage: new Stage(document.createElement('div'), { manual: true, interactive: false, dpr: 1, shadow: 1024, size: [w, h] }) }; }
      setup(bench.stage);
      return await bench.stage.still(24);
    } catch { return null; } // no WebGL
    finally { idle = window.setTimeout(closeBench, 4000); }
  });
  line = run;
  return run;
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
  return picture(`piece:${pieceKey(part, color)}`, () => draw(112, 112, (s) => {
    // an element that only comes with a special part (window glass, a tyre) is drawn from its parent's model
    const parent = def.look === 'extra' ? PARTS.find((p) => p.extras?.some((e) => e.part === part)) : undefined;
    const d = parent ?? def;
    const p: Placement = { uid: 'piece', part: d.id, color, color2: color, x: 0, y: 0, z: 0, w: d.w, d: d.d, rot: 0, facing: d.kind === 'slope' || d.kind === 'detail' ? 'S' : undefined, feature: '', step: 1, source: 'purchase' };
    s.setGround(false);
    s.frame({ cx: 0.5, cy: 0.5, fill: 0.96 }, true);
    s.load([p], { view: 'three-quarter', only: parent ? 1 + parent.extras!.findIndex((e) => e.part === part) : 0 });
  }));
}

/** The picture of a saved version. Without `placements` it only looks for one drawn earlier. */
export function versionPicture(versionId: string, placements?: () => { placements: Placement[]; view: ViewName }): Promise<string | null> {
  return picture(`version:${versionId}`, placements ? () => {
    const m = placements();
    return m.placements.length ? draw(640, 520, (s) => {
      s.setGround(true);
      s.frame({ cx: 0.5, cy: 0.52, fill: 0.98 }, true);
      s.load(m.placements, { view: m.view });
    }) : Promise.resolve(null);
  } : null);
}

export function forgetPictures(versionIds: string[]) {
  for (const id of versionIds) {
    const k = `version:${id}`, u = urls.get(k);
    if (u) { URL.revokeObjectURL(u); urls.delete(k); }
    void store('readwrite', (s) => s.delete(k));
  }
}
