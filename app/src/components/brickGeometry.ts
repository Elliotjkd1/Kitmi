import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ColorId, Placement } from '../engine/types';
import { extraColor } from '../engine/details';
import { PART_BY_ID } from '../engine/catalog';
import { studCells } from '../engine/validate';

/** Brick meshes shared by the interactive viewer and the printable step images. */
export const H = 1.2; // layer height in stud units
const GAP = 0.03;
const geoCache = new Map<string, THREE.BufferGeometry>();
const edgeCache = new Map<string, THREE.EdgesGeometry>();

const BEV = 0.045;
function lathe(r: number, h: number, b: number, seg: number) {
  const pts = [new THREE.Vector2(r, 0), new THREE.Vector2(r, h - b), new THREE.Vector2(r - b * 0.3, h - b * 0.3), new THREE.Vector2(r - b, h), new THREE.Vector2(0.0001, h)];
  const g = new THREE.LatheGeometry(pts, seg);
  return g;
}
function studAt(x: number, z: number, y: number) {
  const g = lathe(0.3, 0.2, 0.045, 20); g.translate(x, y, z); return g;
}
const boxAt = (x0: number, y0: number, z0: number, w: number, h: number, d: number) => {
  const m = Math.min(w, h, d);
  const g = m > 0.2 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(BEV, m * 0.2)) : new THREE.BoxGeometry(w, h, d);
  g.translate(x0 + w / 2, y0 + h / 2, z0 + d / 2); return g.index ? g.toNonIndexed() : g; };
const cylAt = (cx: number, y0: number, cz: number, r: number, h: number, seg = 24) => { const g = lathe(r, h, Math.min(0.045, h * 0.3), seg); g.translate(cx, y0, cz); return g.toNonIndexed(); };

/**
 * Special parts, modelled in a canonical orientation (facing +z / south, width along x, depth 1) then turned to
 * their facing. role 'main' is the part itself; the others are the separate elements that complete it.
 */
const cellsOf = (w: number, d: number) => Array.from({ length: w * d }, (_, k): [number, number] => [k % w, Math.floor(k / w)]);
const lathePts = (pts: [number, number][]) => { const l = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 24); l.translate(0.5, 0, 0.5); return l.toNonIndexed(); };
/** A flat shape pushed out along z. */
const extrude = (pts: [number, number][], depth: number) => { const e = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }); return e.index ? e.toNonIndexed() : e; };
/** An outline seen from above, as thick as `h`. Pulled in a hair so neighbours show a seam. */
const slab = (pts: [number, number][], h: number) => {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length, k = 1 - GAP / 2.5;
  const e = extrude(pts.map(([x, z]) => [cx + (x - cx) * k, -(cz + (z - cz) * k)]), h); e.rotateX(-Math.PI / 2); return e;
};
const studAt_ = (x: number, z: number, y: number) => studAt(x, z, y).toNonIndexed();
function detailParts(part: string, role: 'main' | 'glass' | 'panel' | 'lattice' | 'head' | 'legs' | 'wheel' | 'tyre' | 'side', w: number): THREE.BufferGeometry[] {
  const def = PART_BY_ID[part];
  const h = ((def.hp ?? 3) / 3) * H - GAP;
  const look = def.look;
  const g: THREE.BufferGeometry[] = [];
  const studs = () => { if (def.topStuds && (def.hp ?? 0) % 3 === 0) for (let i = 0; i < w; i++) g.push(studAt_(i + 0.5, 0.5, h)); };
  const frame = (side: number, sill: number, head: number, depth = 1) => {
    g.push(boxAt(GAP / 2, 0, 0.1, side, h, depth - 0.2), boxAt(w - side - GAP / 2, 0, 0.1, side, h, depth - 0.2));
    g.push(boxAt(GAP / 2, 0, 0.1, w - GAP, sill, depth - 0.2), boxAt(GAP / 2, h - head, 0.1, w - GAP, head, depth - 0.2));
  };
  if (look === 'window' || look === 'lattice-window') {
    if (role === 'main') { frame(0.22, 0.28, 0.3); studs(); }
    if (role === 'glass') g.push(boxAt(0.2, 0.28, 0.42, w - 0.4, h - 0.58, 0.08));
    if (role === 'lattice') {
      // diamond lattice: thin diagonal bars in each opening
      const ih = h - 0.58, iw = w - 0.44;
      for (let k = -3; k <= 3; k++) for (const sgn of [1, -1]) {
        const bar = new THREE.BoxGeometry(0.06, Math.hypot(iw, ih) * 1.1, 0.06);
        bar.rotateZ(sgn * Math.PI / 4);
        bar.translate(w / 2 + k * 0.55, 0.28 + ih / 2, 0.45);
        g.push(bar.toNonIndexed());
      }
      g.push(boxAt(w / 2 - 0.05, 0.28, 0.42, 0.1, ih, 0.1));
      // keep the bars inside the opening by clipping their vertices
      for (const b of g) {
        const pos = b.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          pos.setX(i, Math.min(w - 0.22, Math.max(0.22, pos.getX(i))));
          pos.setY(i, Math.min(0.28 + ih, Math.max(0.28, pos.getY(i))));
        }
      }
    }
  } else if (look === 'door') {
    if (role === 'main') { frame(0.3, 0.1, 0.35); studs(); }
    if (role === 'panel') {
      // 60623: solid lower panel, four open panes above bounded by stiles, rails and muntins
      const ph = h - 0.45, x0 = 0.32, W = w - 0.64, z0 = 0.35, t = 0.22, bar = 0.14;
      const yU = 0.1 + ph * 0.45, yT = 0.1 + ph, hu = yT - yU;
      g.push(boxAt(x0, 0.1, z0, W, ph * 0.45, t));
      g.push(boxAt(x0 + 0.3, 0.35, z0 + t, W - 0.6, ph * 0.45 - 0.5, 0.04)); // raised panel
      g.push(boxAt(x0, yU, z0, bar, hu, t), boxAt(x0 + W - bar, yU, z0, bar, hu, t)); // stiles
      g.push(boxAt(x0, yT - bar, z0, W, bar, t), boxAt(x0, yU + hu / 2 - bar / 2, z0, W, bar, t)); // top rail, middle muntin
      g.push(boxAt(x0 + W / 2 - bar / 2, yU, z0, bar, hu, t)); // vertical muntin
      g.push(cylAt(w - 0.7, ph * 0.42, 0.62, 0.08, 0.08, 8));
    }
  } else if (look === 'fence') {
    g.push(boxAt(GAP / 2, 0, 0.1, w - GAP, H / 3 - GAP, 0.8));
    for (let i = 0; i < w * 2; i++) {
      g.push(boxAt(0.12 + i * 0.5, H / 3, 0.4, 0.26, h - H / 3 - 0.2, 0.14));
      const tip = new THREE.ConeGeometry(0.18, 0.22, 4); tip.rotateY(Math.PI / 4); tip.translate(0.25 + i * 0.5, h - 0.1, 0.47); g.push(tip.toNonIndexed());
    }
    g.push(boxAt(GAP / 2, h * 0.62, 0.3, w - GAP, 0.16, 0.12));
  } else if (look === 'flower') {
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.push(cylAt(0.5 + Math.cos(a) * 0.22, 0, 0.5 + Math.sin(a) * 0.22, 0.2, h, 12)); }
    g.push(cylAt(0.5, h, 0.5, 0.14, 0.08, 10));
  } else if (look === 'round-plate') {
    g.push(cylAt(0.5, 0, 0.5, 0.46, h), studAt_(0.5, 0.5, h));
  } else if (look === 'side-stud') {
    // 1x1 brick with a side stud on its +z face; the round tile sits on that stud, a plate thickness proud
    if (role === 'main') { g.push(boxAt(GAP / 2, 0, GAP / 2, 1 - GAP, h, 1 - GAP)); studs(); }
    if (role === 'side') { const c = new THREE.CylinderGeometry(0.46, 0.46, 0.38, 20); c.rotateX(Math.PI / 2); c.translate(0.5, h / 2, 1 - GAP / 2 + 0.19); g.push(c.toNonIndexed()); }
  } else if (look === 'round-tile') {
    g.push(cylAt(0.5, 0, 0.5, 0.46, h));
  } else if (look === 'cone') {
    g.push(lathePts([[0.47, 0], [0.47, 0.18], [0.3, h - 0.06], [0.27, h], [0.0001, h]]), studAt_(0.5, 0.5, h));
  } else if (look === 'shape') {
    if (def.outline) { // seen from above: wedges, round corners, discs
      if (def.grille) { g.push(boxAt(GAP / 2, 0, GAP / 2, w - GAP, h * 0.45, 1 - GAP)); for (let i = 0; i < 4; i++) g.push(boxAt(GAP / 2, h * 0.4, 0.06 + i * 0.25, w - GAP, h * 0.6, 0.13)); }
      else g.push(slab(def.outline, h));
      if (def.topStuds) for (const [i, j] of def.studMask ?? cellsOf(w, def.d)) g.push(studAt_(i + 0.5, j + 0.5, h));
    } else if (def.side) { // seen from the side: slopes and curves, as wide as the part
      const e = extrude(def.side, w - GAP); e.rotateY(-Math.PI / 2); e.translate(w - GAP / 2, 0, 0); g.push(e);
      if (def.topStuds) for (const [i, j] of def.studMask ?? cellsOf(w, def.d)) g.push(studAt_(i + 0.5, j + 0.5, h));
    } else if (def.front) { const e = extrude(def.front, def.d - GAP); e.translate(0, 0, GAP / 2); g.push(e); studs(); }
  } else if (look === 'wheels') {
    // holder plate under the chassis (top flush with the layer top); wheels on axles at both ends, along x
    const top = H - GAP, py = H - H / 3, cy = H - H / 6;
    const axle = (x0: number, len: number, r: number, seg = 24) => { const c = new THREE.CylinderGeometry(r, r, len, seg); c.rotateZ(Math.PI / 2); c.translate(x0 + len / 2, cy, 1); return c.toNonIndexed(); };
    if (role === 'main') { g.push(boxAt(1 + GAP / 2, py, GAP / 2, 2 - GAP, top - py, 2 - GAP)); for (const [i, j] of def.studMask ?? []) g.push(studAt_(i + 0.5, j + 0.5, top)); g.push(axle(0.55, 2.9, 0.12, 10)); }
    if (role === 'tyre') { g.push(axle(0.12, 0.62, 0.86), axle(3.26, 0.62, 0.86)); }
    if (role === 'wheel') { g.push(axle(0.04, 0.74, 0.52), axle(3.22, 0.74, 0.52)); }
  } else if (look === 'figure') {
    const legsH = 1.35, torsoH = 1.3, headH = 1.05;
    if (role === 'legs') { g.push(boxAt(0.32, 0, 0.3, 0.66, legsH, 0.42), boxAt(1.02, 0, 0.3, 0.66, legsH, 0.42), boxAt(0.3, legsH - 0.3, 0.3, 1.4, 0.3, 0.42)); }
    if (role === 'main') {
      const t = new THREE.CylinderGeometry(0.55, 0.78, torsoH, 4, 1); t.rotateY(Math.PI / 4); t.scale(1, 1, 0.48); t.translate(1, legsH + torsoH / 2, 0.5); g.push(t.toNonIndexed());
      g.push(boxAt(0.05, legsH + 0.2, 0.35, 0.3, torsoH - 0.3, 0.3), boxAt(1.65, legsH + 0.2, 0.35, 0.3, torsoH - 0.3, 0.3));
    }
    if (role === 'head') { g.push(cylAt(1, legsH + torsoH, 0.5, 0.38, headH * 0.8), studAt_(1, 0.5, legsH + torsoH + headH * 0.8)); }
  } else {
    g.push(boxAt(GAP / 2, 0, GAP / 2, w - GAP, Math.max(0.2, h), 1 - GAP));
  }
  return g;
}

function orient(parts: THREE.BufferGeometry[], p: Placement, w: number, d = 1) {
  const merged = mergeGeometries(parts.map((g) => { if (g.getAttribute('uv')) g.deleteAttribute('uv'); return g; }))!;
  merged.translate(-w / 2, 0, -d / 2);
  merged.rotateY({ S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[p.facing ?? 'S']);
  merged.translate(p.w / 2, 0, p.d / 2);
  return merged;
}

function detailGeometry(p: Placement, role: Parameters<typeof detailParts>[1]): THREE.BufferGeometry {
  const key = `${p.part}|${role}|${p.facing ?? ''}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const def = PART_BY_ID[p.part];
  const w = def.w;
  const parts = detailParts(p.part, role, w);
  const g = parts.length ? orient(parts, p, w, def.d) : new THREE.BufferGeometry();
  geoCache.set(key, g);
  return g;
}

/** Everything drawn for one placement: the part, plus the separate elements that complete a special part. */
export interface RenderItem { key: string; geometry: () => THREE.BufferGeometry; color: ColorId }
export function renderItems(p: Placement): RenderItem[] {
  const def = PART_BY_ID[p.part];
  const main: RenderItem = { key: `${p.part}|${p.w}x${p.d}|${p.facing ?? ''}`, geometry: () => geometryFor(p), color: p.color };
  if (def?.kind !== 'detail') return [main];
  const out = [main];
  for (const e of def.extras ?? []) {
    const look = PART_BY_ID[e.part]?.name ?? '';
    const role = e.color === 'wheel' ? 'wheel' : e.color === 'tyre' ? 'tyre' : e.color === 'glass' ? 'glass' : e.color === 'skin' ? 'head' : def.look === 'side-stud' ? 'side' : def.look === 'door' ? 'panel' : def.look === 'figure' ? 'legs' : /lattice/i.test(look) ? 'lattice' : 'glass';
    out.push({ key: `${p.part}|${role}|${p.facing ?? ''}`, geometry: () => detailGeometry(p, role), color: extraColor(p, e.color, e.part) });
  }
  return out;
}

/** Geometry for a placement, in local coords with the min corner at the origin. */
export function geometryFor(p: Placement): THREE.BufferGeometry {
  const key = `${p.part}|${p.w}x${p.d}|${p.facing ?? ''}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const def = PART_BY_ID[p.part];
  if (def?.kind === 'detail') { const g = detailGeometry(p, 'main'); geoCache.set(key, g); return g; }
  const parts: THREE.BufferGeometry[] = [];
  if (def?.kind === 'slope' && p.facing) {
    const lateral = p.facing === 'N' || p.facing === 'S' ? p.w : p.d;
    // profile in (along-facing, height): inner stud half full height, outer half slopes down
    const s = new THREE.Shape();
    s.moveTo(GAP / 2, 0); s.lineTo(2 - GAP / 2, 0); s.lineTo(2 - GAP / 2, 0.22); s.lineTo(1, H - GAP); s.lineTo(GAP / 2, H - GAP); s.lineTo(GAP / 2, 0);
    const ex = new THREE.ExtrudeGeometry(s, { depth: lateral - GAP, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 1 });
    ex.rotateY(-Math.PI / 2); // shape-x -> +z (descends towards +z = S), extrusion -> -x
    ex.translate(lateral - GAP / 2, 0, 0);
    { const e2 = ex.index ? ex.toNonIndexed() : ex; e2.deleteAttribute('uv'); parts.push(e2); }
    for (let i = 0; i < lateral; i++) { const t = studAt(i + 0.5, 0.5, H - GAP).toNonIndexed(); t.deleteAttribute('uv'); parts.push(t); }
    // centre, rotate to facing, move to min corner
    const merged = mergeGeometries(parts)!;
    merged.translate(-lateral / 2, 0, -1);
    const ang = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[p.facing];
    merged.rotateY(ang);
    merged.translate(p.w / 2, 0, p.d / 2);
    geoCache.set(key, merged);
    return merged;
  }
  const round = def?.kind === 'round';
  const bh = def?.kind === 'tile' || def?.kind === 'plate' ? H / 3 - GAP : H - GAP; // plates and tiles are a third of a brick tall
  const body = round ? cylAt(p.w / 2, 0, p.d / 2, 0.48, bh) : boxAt(GAP / 2, 0, GAP / 2, p.w - GAP, bh, p.d - GAP);
  parts.push(body);
  for (const [x, z] of studCells({ ...p, x: 0, z: 0 })) parts.push(studAt(x + 0.5, z + 0.5, bh).toNonIndexed());
  const merged = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }))!;
  geoCache.set(key, merged);
  return merged;
}

export function edgesFor(p: Placement) {
  const key = `${p.part}|${p.w}x${p.d}|${p.facing ?? ''}`;
  let e = edgeCache.get(key);
  if (!e) { e = new THREE.EdgesGeometry(geometryFor(p), 30); edgeCache.set(key, e); }
  return e;
}

