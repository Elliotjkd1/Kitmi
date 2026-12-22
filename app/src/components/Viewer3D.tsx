import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Placement } from '../engine/types';
import { COLOR_BY_ID } from '../engine/catalog';
import { H, edgesFor, renderItems } from './brickGeometry';
import { layerOffsets } from '../engine/heights';
import { VIEW_DIRS, type ViewName } from '../engine/view';

export interface ViewerProps {
  placements: Placement[];
  step?: number | null; // show bricks up to this step, highlighting the step itself
  selected?: string | null;
  onSelect?: (uid: string | null) => void;
  autoRotate?: boolean;
  className?: string;
  resetSignal?: number;
  view?: ViewName; // opening camera; the engine's visibility check uses the same direction
}

export default function Viewer3D({ placements, step = null, selected = null, onSelect, autoRotate = false, className, resetSignal = 0, view = 'three-quarter' }: ViewerProps) {
  const viewRef = useRef(view);
  viewRef.current = view;
  const host = useRef<HTMLDivElement>(null);
  const ctx = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls; group: THREE.Group; frame: number; fit: () => void } | null>(null);
  const [webglError, setWebglError] = useState(false);
  const lastKey = useRef('');
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // ---- init once
  useEffect(() => {
    const el = host.current!;
    lastKey.current = ''; // a fresh scene always needs a camera fit (also covers StrictMode double-mount)
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); }
    catch { setWebglError(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(30, 60, 25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const fillLight = new THREE.DirectionalLight(0xfff1e0, 0.6);
    fillLight.position.set(-30, 20, -20);
    scene.add(fillLight);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64), new THREE.ShadowMaterial({ opacity: 0.12 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const group = new THREE.Group();
    scene.add(group);

    const fit = () => {
      const box = new THREE.Box3().setFromObject(group);
      if (box.isEmpty()) return;
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const r = Math.max(size.x, size.y * 1.3, size.z) * 0.5 + 2;
      const dist = r / Math.tan((camera.fov * Math.PI) / 360) * 1.25;
      const [vx, vy, vz] = VIEW_DIRS[viewRef.current]; const vl = Math.hypot(vx, vy, vz) / Math.hypot(0.62, 0.55, 0.75);
      camera.position.set(center.x + (dist * vx) / vl, center.y + (dist * vy) / vl, center.z + (dist * vz) / vl);
      controls.target.copy(center);
      sun.position.set(center.x + 40, 80, center.z + 30);
      sun.target.position.copy(center); sun.target.updateMatrixWorld();
      const sc = sun.shadow.camera as THREE.OrthographicCamera;
      const ext = Math.max(size.x, size.z) * 0.9 + 6;
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.far = 300; sc.updateProjectionMatrix();
      controls.update();
    };

    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // click-to-select (ignore drags)
    let down: [number, number] | null = null;
    const ray = new THREE.Raycaster();
    const onDown = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) { down = null; return; }
      down = null;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(group.children.filter((c) => (c as THREE.InstancedMesh).isInstancedMesh), false);
      const h = hits.find((x) => x.instanceId !== undefined);
      onSelectRef.current?.(h ? (h.object.userData.uids as string[])[h.instanceId!] : null);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      ctx.current!.frame = requestAnimationFrame(loop);
    };
    ctx.current = { renderer, scene, camera, controls, group, frame: 0, fit };
    if (import.meta.env.DEV) (window as unknown as { __kwViewer: unknown }).__kwViewer = ctx.current;
    ctx.current.frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(ctx.current?.frame ?? 0);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      ctx.current = null;
    };
  }, []);

  useEffect(() => { if (ctx.current) { ctx.current.controls.autoRotate = autoRotate; ctx.current.controls.autoRotateSpeed = 1.2; } }, [autoRotate]);

  // ---- (re)build meshes from placements
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    for (const ch of [...c.group.children]) {
      c.group.remove(ch);
      if ((ch as THREE.Mesh).material) ((ch as THREE.Mesh).material as THREE.Material).dispose();
      if ((ch as THREE.InstancedMesh).isInstancedMesh) (ch as THREE.InstancedMesh).dispose();
    }
    const visible = step == null ? placements : placements.filter((p) => p.step <= step);
    if (!placements.length) return;
    // centre the model on the origin (x/z)
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of placements) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x + p.w); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z + p.d); }
    const ox = -(minX + maxX) / 2, oz = -(minZ + maxZ) / 2;
    const yAt = layerOffsets(placements); // plate layers are 1/3 tall

    // each placement can draw several elements (a window frame plus its glass, a door frame plus its door)
    const groups = new Map<string, { p: Placement; color: number; geometry: () => THREE.BufferGeometry }[]>();
    for (const p of visible) for (const it of renderItems(p)) {
      const k = `${it.key}|${COLOR_BY_ID[it.color]?.trans ? 'T' : 'O'}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push({ p, color: it.color, geometry: it.geometry });
    }
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const white = new THREE.Color('#ffffff');
    for (const [k, list] of groups) {
      const trans = k.endsWith('|T');
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0, transparent: trans, opacity: trans ? 0.55 : 1 });
      const mesh = new THREE.InstancedMesh(list[0].geometry(), mat, list.length);
      mesh.castShadow = !trans; mesh.receiveShadow = true;
      list.forEach(({ p, color }, i) => {
        m.makeTranslation(p.x + ox, yAt(p.y) * H, p.z + oz);
        mesh.setMatrixAt(i, m);
        col.set(COLOR_BY_ID[color]?.hex ?? '#999999');
        if (step != null && p.step < step) col.lerp(white, 0.35);
        mesh.setColorAt(i, col);
      });
      mesh.userData.uids = list.map(({ p }) => p.uid);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      c.group.add(mesh);
    }
    // outlines: current step + selection
    const outline = (p: Placement, color: string) => {
      const ls = new THREE.LineSegments(edgesFor(p), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }));
      ls.position.set(p.x + ox, yAt(p.y) * H, p.z + oz);
      c.group.add(ls);
    };
    if (step != null) for (const p of visible) if (p.step === step) outline(p, '#111111');
    const sel = placements.find((p) => p.uid === selected);
    if (sel && (step == null || sel.step <= step)) outline(sel, '#f5b400');

    // refit camera only when the model's extent changes (not when stepping)
    const key = `${placements.length}|${minX},${maxX},${minZ},${maxZ}|${Math.max(...placements.map((p) => p.y))}`;
    if (key !== lastKey.current) { lastKey.current = key; c.fit(); }
  }, [placements, step, selected]);

  useEffect(() => { if (resetSignal) ctx.current?.fit(); }, [resetSignal]);
  useEffect(() => { ctx.current?.fit(); }, [view]);

  if (webglError) return <div className={`viewer viewer-fallback ${className ?? ''}`}>3D preview needs WebGL, which is unavailable in this browser.</div>;
  return <div ref={host} className={`viewer ${className ?? ''}`} aria-label="Interactive 3D brick model — drag to rotate, scroll to zoom, right-drag to pan" role="img" />;
}
