import * as THREE from 'three';
import type { Placement } from '../engine/types';
import { COLOR_BY_ID } from '../engine/catalog';
import { layerOffsets } from '../engine/heights';
import { PART_BY_ID } from '../engine/catalog';
import { H, renderItems } from './brickGeometry';

/** Plain box outline (no stud circles, which would swamp the colour at print size). */
const boxEdges = new Map<string, THREE.EdgesGeometry>();
function outlineFor(p: Placement) {
  const kind = PART_BY_ID[p.part]?.kind;
  const h = (kind === 'plate' || kind === 'tile' ? H / 3 : H) - 0.03;
  const key = `${p.w}x${p.d}x${h}`;
  let e = boxEdges.get(key);
  if (!e) { const b = new THREE.BoxGeometry(p.w - 0.03, h, p.d - 0.03); b.translate(p.w / 2, h / 2, p.d / 2); e = new THREE.EdgesGeometry(b); boxEdges.set(key, e); }
  return e;
}

/**
 * Render one picture per assembly step (offscreen WebGL), from a fixed camera so the pages read like a
 * printed manual: earlier steps faded, the bricks added in this step in full colour with a dark outline.
 * Returns PNG data URLs, or null if WebGL is unavailable.
 */
export async function renderStepImages(placements: Placement[], stepCount: number, width = 520, height = 390,
  onProgress?: (done: number) => void): Promise<string[] | null> {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); }
  catch { return null; }
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor('#ffffff');

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff1e0, 0.6);
  fill.position.set(-30, 20, -20);
  scene.add(fill);

  // fixed framing for the whole model
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of placements) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x + p.w); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z + p.d); }
  const ox = -(minX + maxX) / 2, oz = -(minZ + maxZ) / 2;
  const yAt = layerOffsets(placements);
  const top = Math.max(...placements.map((p) => yAt(p.y + 1))) * H;
  const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 2000);
  const r = Math.max(maxX - minX, top * 1.3, maxZ - minZ) * 0.5 + 2;
  const dist = (r / Math.tan((camera.fov * Math.PI) / 360)) * 0.78; // tight framing: the model fills the picture
  const center = new THREE.Vector3(0, top / 2, 0);
  camera.position.set(dist * 0.62, top / 2 + dist * 0.55, dist * 0.75);
  camera.lookAt(center);
  sun.position.set(40, 80, 30);

  const white = new THREE.Color('#ffffff');
  const col = new THREE.Color();
  const m = new THREE.Matrix4();
  const out: string[] = [];
  for (let n = 1; n <= stepCount; n++) {
    const group = new THREE.Group();
    const groups = new Map<string, { p: Placement; color: number; geometry: () => THREE.BufferGeometry }[]>();
    for (const p of placements) {
      if (p.step > n) continue;
      for (const it of renderItems(p)) {
        const k = `${it.key}|${COLOR_BY_ID[it.color]?.trans ? 'T' : 'O'}`;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k)!.push({ p, color: it.color, geometry: it.geometry });
      }
    }
    const disposables: { dispose(): void }[] = [];
    for (const [k, list] of groups) {
      const trans = k.endsWith('|T');
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0, transparent: trans, opacity: trans ? 0.55 : 1 });
      disposables.push(mat);
      const mesh = new THREE.InstancedMesh(list[0].geometry(), mat, list.length);
      list.forEach(({ p, color }, i) => {
        m.makeTranslation(p.x + ox, yAt(p.y) * H, p.z + oz);
        mesh.setMatrixAt(i, m);
        col.set(COLOR_BY_ID[color]?.hex ?? '#999999');
        if (p.step < n) col.lerp(white, 0.55);
        mesh.setColorAt(i, col);
      });
      group.add(mesh);
    }
    for (const p of placements) if (p.step === n) {
      const lm = new THREE.LineBasicMaterial({ color: "#d4380d" }); // orange outline: new this step
      disposables.push(lm);
      const ls = new THREE.LineSegments(outlineFor(p), lm);
      ls.position.set(p.x + ox, yAt(p.y) * H, p.z + oz);
      group.add(ls);
    }
    scene.add(group);
    renderer.render(scene, camera);
    out.push(renderer.domElement.toDataURL('image/png'));
    scene.remove(group);
    for (const d of disposables) d.dispose();
    onProgress?.(n);
    if (n % 4 === 0) await new Promise((res) => setTimeout(res, 0)); // keep the page responsive
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
