import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Placement } from '../engine/types';
import { PART_BY_ID } from '../engine/catalog';
import { studCells } from '../engine/validate';

/** Brick meshes shared by the interactive viewer and the printable step images. */
export const H = 1.2; // layer height in stud units
const GAP = 0.03;
const geoCache = new Map<string, THREE.BufferGeometry>();
const edgeCache = new Map<string, THREE.EdgesGeometry>();

function studAt(x: number, z: number, y: number) {
  const g = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 16);
  g.translate(x, y + 0.09, z);
  return g;
}

/** Geometry for a placement, in local coords with the min corner at the origin. */
export function geometryFor(p: Placement): THREE.BufferGeometry {
  const key = `${p.part}|${p.w}x${p.d}|${p.facing ?? ''}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const def = PART_BY_ID[p.part];
  const parts: THREE.BufferGeometry[] = [];
  if (def?.kind === 'slope' && p.facing) {
    const lateral = p.facing === 'N' || p.facing === 'S' ? p.w : p.d;
    // profile in (along-facing, height): inner stud half full height, outer half slopes down
    const s = new THREE.Shape();
    s.moveTo(GAP / 2, 0); s.lineTo(2 - GAP / 2, 0); s.lineTo(2 - GAP / 2, 0.22); s.lineTo(1, H - GAP); s.lineTo(GAP / 2, H - GAP); s.lineTo(GAP / 2, 0);
    const ex = new THREE.ExtrudeGeometry(s, { depth: lateral - GAP, bevelEnabled: false });
    ex.rotateY(-Math.PI / 2); // shape-x -> +z (descends towards +z = S), extrusion -> -x
    ex.translate(lateral - GAP / 2, 0, 0);
    parts.push(ex.toNonIndexed());
    for (let i = 0; i < lateral; i++) parts.push(studAt(i + 0.5, 0.5, H - GAP).toNonIndexed());
    // centre, rotate to facing, move to min corner
    const merged = mergeGeometries(parts)!;
    merged.translate(-lateral / 2, 0, -1);
    const ang = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[p.facing];
    merged.rotateY(ang);
    merged.translate(p.w / 2, 0, p.d / 2);
    merged.computeVertexNormals();
    geoCache.set(key, merged);
    return merged;
  }
  const round = def?.kind === 'round';
  const bh = def?.kind === 'tile' || def?.kind === 'plate' ? H / 3 - GAP : H - GAP; // plates and tiles are a third of a brick tall
  const body = round ? new THREE.CylinderGeometry(0.48, 0.48, bh, 20) : new THREE.BoxGeometry(p.w - GAP, bh, p.d - GAP);
  body.translate(p.w / 2, bh / 2, p.d / 2);
  parts.push(body.toNonIndexed());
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

