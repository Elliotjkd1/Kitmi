/**
 * Kitmi stage: the 3D bench used by the redesign prototype (three.js, no framework).
 * Reads the engine's own Placement[] (plus yy = layerOffsets(y)), so it is a drop-in reference for Viewer3D.tsx.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { COLOR_BY_ID } from './engine/catalog';
import { H, edgesFor, renderItems } from './components/brickGeometry';
import { VIEW_DIRS, type ViewName } from './engine/view';

type P = any;
interface Item { mesh: THREE.InstancedMesh; i: number; p: P; order: number; base: THREE.Vector3; color: THREE.Color; key: number }
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const INK = '#2B2456';

const quadVS = 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}';
const outFS = `varying vec2 u; uniform sampler2D a; uniform sampler2D b; uniform float k;
vec3 neutral(vec3 c){float s=.8-.04,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float e=1.-s;float n=1.-e*e/(p+e-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec4 t=mix(texture2D(a,u),texture2D(b,u),k);float al=clamp(t.a,0.,1.);vec3 c=al>.0001?t.rgb/al:vec3(0.);c=enc(neutral(c));gl_FragColor=vec4(c*al,al);}`;
const accFS = 'varying vec2 u; uniform sampler2D a; uniform float w; void main(){vec4 t=texture2D(a,u);gl_FragColor=vec4(t.rgb,t.a)*w;}';

export class Stage {
  el: HTMLElement; r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, 1, 1, 800);
  ctl: OrbitControls; group = new THREE.Group(); lines = new THREE.Group(); items: Item[] = []; build: any = null;
  key = new THREE.DirectionalLight(0xfffaf0, 2.5); sky = new THREE.DirectionalLight(0xffffff, 0); hemi = new THREE.HemisphereLight(0xffffff, 0xcfc8f8, 1.35);
  rtA: THREE.WebGLRenderTarget; rtB: THREE.WebGLRenderTarget; fs: THREE.Scene; fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad: THREE.Mesh; mOut: THREE.ShaderMaterial; mAcc: THREE.ShaderMaterial;
  n = 0; maxN: number; raf = 0; dirty = true; anim: ((t: number) => boolean) | null = null; animT0 = 0; stepN: number | null = null; sel: string | null = null; ext = 10; center = new THREE.Vector3();
  frameTo = { cx: 0.5, cy: 0.5, fill: 0.8 }; frameNow = { cx: 0.5, cy: 0.5, fill: 0.8 }; radius = 10; spinSpeed = 0; view: ViewName = 'three-quarter'; opt: any; dead = false; ro: ResizeObserver; vis = true; io: IntersectionObserver | null = null; keyDir = new THREE.Vector3(0.5, 1, 0.42).normalize(); onSelect: ((p: P | null) => void) | null = null; onIdle: (() => void) | null = null;
  constructor(el: HTMLElement, opt: any = {}) {
    this.el = el; this.opt = opt; this.maxN = opt.samples ?? 64;
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(opt.dpr ?? Math.min(window.devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.setClearColor(0, 0);
    r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
    el.appendChild(r.domElement);
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; this.scene.environmentIntensity = 0.28;
    for (const l of [this.key, this.sky]) { l.castShadow = true; l.shadow.mapSize.set(opt.shadow ?? 1536, opt.shadow ?? 1536); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; this.scene.add(l, l.target); }
    this.sky.castShadow = true; this.scene.add(this.hemi);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShadowMaterial({ color: opt.shadowColor ?? '#3a2f8f', opacity: opt.shadowOpacity ?? 0.42 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; ground.receiveShadow = true; this.scene.add(ground, this.group, this.lines);
    const o = { type: THREE.HalfFloatType, samples: 4, colorSpace: THREE.LinearSRGBColorSpace } as any;
    this.rtA = new THREE.WebGLRenderTarget(4, 4, o); this.rtB = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 0, depthBuffer: false, type: THREE.FloatType });
    this.mOut = new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: outFS, uniforms: { a: { value: this.rtA.texture }, b: { value: this.rtB.texture }, k: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.mAcc = new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: accFS, uniforms: { a: { value: this.rtA.texture }, w: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor, blendAlpha: 1 } as any);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mOut); this.quad.frustumCulled = false; this.fs = new THREE.Scene(); this.fs.add(this.quad);
    const c = this.ctl = new OrbitControls(this.cam, r.domElement); c.enableDamping = true; c.dampingFactor = 0.09; c.enablePan = false; c.enableZoom = opt.zoom ?? false; c.minPolarAngle = 0.35; c.maxPolarAngle = 1.5; c.rotateSpeed = 0.8;
    c.addEventListener('change', () => this.touch()); c.addEventListener('start', () => { this.spinSpeed = 0; });
    if (opt.interactive === false) { c.enabled = false; r.domElement.style.pointerEvents = 'none'; r.domElement.style.touchAction = 'auto'; }
    let d: [number, number] | null = null; const ray = new THREE.Raycaster();
    r.domElement.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; });
    r.domElement.addEventListener('pointerup', (e) => { if (!d || !this.onSelect || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return; const b = r.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.cam);
      const h = ray.intersectObjects(this.group.children, false).find((x) => x.instanceId !== undefined); const p = h ? (h.object.userData.ps as P[])[h.instanceId!] : null; this.select(p?.uid ?? null); this.onSelect(p); });
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el);
    if (typeof IntersectionObserver !== 'undefined') { this.io = new IntersectionObserver((x) => { this.vis = x[0].isIntersecting; }); this.io.observe(el); }
    this.size(); if (!opt.manual) { const f = (t: number) => { if (this.dead) return; this.raf = requestAnimationFrame(f); if (this.vis) this.tick(t); }; this.raf = requestAnimationFrame(f); }
  }
  touch() { this.n = 0; this.dirty = true; }
  size() { const w = this.el.clientWidth || 2, h = this.el.clientHeight || 2; this.r.setSize(w, h, false); const v = this.r.getDrawingBufferSize(new THREE.Vector2()); this.rtA.setSize(v.x, v.y); this.rtB.setSize(v.x, v.y); this.cam.aspect = w / h; this.place(true); }
  /** where the model sits in the canvas: centre as fractions, fill = share of the shorter side its sphere may take */
  frame(f: Partial<{ cx: number; cy: number; fill: number }>, now = false) { this.frameTo = { ...this.frameTo, ...f }; if (now || reduced()) this.frameNow = { ...this.frameTo }; this.place(true); }
  place(keep = true) {
    const w = this.el.clientWidth || 2, h = this.el.clientHeight || 2, f = this.frameNow;
    const half = Math.tan((this.cam.fov * Math.PI) / 360); const fitH = (f.fill * Math.min(w, h * 1.25)) / h; const dist = this.radius / half / Math.max(0.05, fitH);
    const dir = this.cam.position.clone().sub(this.ctl.target); if (dir.lengthSq() < 0.01) dir.set(0.62, 0.42, 0.75); dir.normalize();
    this.ctl.target.copy(this.center); this.cam.position.copy(this.center).addScaledVector(dir, dist); this.cam.near = Math.max(1, dist - 120); this.cam.far = dist + 400;
    this.cam.setViewOffset(w, h, (0.5 - f.cx) * w, (0.5 - f.cy) * h, w, h); this.cam.updateProjectionMatrix(); this.touch();
  }
  setView(v: ViewName | [number, number, number], smooth = true) {
    const d = new THREE.Vector3(...(Array.isArray(v) ? v : v === 'three-quarter' ? [0.6, 0.42, 0.75] : VIEW_DIRS[v]) as [number, number, number]).normalize();
    const from = this.cam.position.clone().sub(this.ctl.target).normalize(); const L = () => this.cam.position.distanceTo(this.ctl.target);
    if (!smooth || reduced()) { this.cam.position.copy(this.ctl.target).addScaledVector(d, L() || 50); this.ctl.update(); this.place(); return; }
    const s0 = new THREE.Spherical().setFromVector3(from), s1 = new THREE.Spherical().setFromVector3(d); let dt = s1.theta - s0.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt));
    const t0 = performance.now(); const go = () => { if (this.dead) return; const k = clamp((performance.now() - t0) / 620), e = 1 - Math.pow(1 - k, 3); this.cam.position.copy(this.ctl.target).add(new THREE.Vector3().setFromSpherical(new THREE.Spherical(L(), s0.phi + (s1.phi - s0.phi) * e, s0.theta + dt * e))); this.touch(); if (k < 1) requestAnimationFrame(go); }; go();
  }
  load(build: any, o: { view?: any } = {}) {
    for (const m of [...this.group.children] as THREE.InstancedMesh[]) { this.group.remove(m); (m.material as THREE.Material).dispose(); m.dispose(); }
    this.build = build; this.items = []; this.sel = null; this.stepN = null; this.anim = null; const ps: P[] = build.p;
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity, top = 0; for (const p of ps) { a = Math.min(a, p.x); b = Math.max(b, p.x + p.w); c = Math.min(c, p.z); d = Math.max(d, p.z + p.d); top = Math.max(top, (p.yy + 1) * H); }
    const ox = -(a + b) / 2, oz = -(c + d) / 2; const ord = new Map([...ps].sort((p, q) => p.step - q.step || p.yy - q.yy || p.x + p.z - q.x - q.z).map((p, i) => [p.uid, i]));
    const g = new Map<string, { p: P; color: number; geo: () => THREE.BufferGeometry }[]>();
    for (const p of ps) for (const it of renderItems(p)) { const k = it.key + (COLOR_BY_ID[it.color]?.trans ? '|T' : '|O'); (g.get(k) ?? g.set(k, []).get(k)!).push({ p, color: it.color, geo: it.geometry }); }
    for (const [k, l] of g) {
      const T = k.endsWith('|T'); const mat = new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0, transparent: T, opacity: T ? 0.42 : 1 }); const m = new THREE.InstancedMesh(l[0].geo(), mat, l.length); m.castShadow = !T; m.receiveShadow = true; m.frustumCulled = false; m.userData.ps = l.map((x) => x.p);
      l.forEach(({ p, color }, i) => { const base = new THREE.Vector3(p.x + ox, p.yy * H, p.z + oz); const col = new THREE.Color(COLOR_BY_ID[color]?.hex ?? '#999'); this.items.push({ mesh: m, i, p, order: ord.get(p.uid)!, base, color: col, key: 0 }); m.setMatrixAt(i, new THREE.Matrix4().setPosition(base)); m.setColorAt(i, col); }); this.group.add(m);
    }
    this.center.set(0, top * 0.46, 0); this.radius = Math.hypot(b - a, top, d - c) / 2; this.ext = this.radius + 3; this.lights(); this.setView(o.view ?? 'three-quarter', false); this.paint();
  }
  lights() { for (const l of [this.key, this.sky]) { const s = l.shadow.camera as THREE.OrthographicCamera, e = this.ext * 1.15; s.left = -e; s.right = e; s.top = e; s.bottom = -e; s.near = 1; s.far = 300; s.updateProjectionMatrix(); l.target.position.copy(this.center); l.target.updateMatrixWorld(); } }
  /** colours + visibility for the current step and selection */
  paint() {
    const s = this.stepN; const wh = new THREE.Color('#EFEDF9'); const m = new THREE.Matrix4(); const seen = new Set<THREE.InstancedMesh>();
    for (const it of this.items) { const on = s == null || it.p.step <= s; m.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0).setPosition(it.base); it.mesh.setMatrixAt(it.i, m); const c = it.color.clone(); if (s != null && it.p.step < s) c.lerp(wh, 0.5); it.mesh.setColorAt(it.i, c); seen.add(it.mesh); }
    for (const x of seen) { x.instanceMatrix.needsUpdate = true; x.instanceColor!.needsUpdate = true; }
    for (const l of [...this.lines.children] as THREE.LineSegments[]) { this.lines.remove(l); (l.material as THREE.Material).dispose(); }
    const done = new Set<string>(); for (const it of this.items) { if (done.has(it.p.uid)) continue; if (it.p.uid === this.sel || (s != null && it.p.step === s)) { done.add(it.p.uid); const l = new THREE.LineSegments(edgesFor(it.p), new THREE.LineBasicMaterial({ color: INK })); l.position.copy(it.base); this.lines.add(l); } }
    this.touch();
  }
  select(uid: string | null) { this.sel = uid; this.paint(); }
  setStep(n: number | null) { const prev = this.stepN; this.stepN = n; this.anim = null; this.paint(); if (n != null && prev != null && n === prev + 1 && !reduced()) this.drop((it) => it.p.step === n, 340, 60); }
  /** the given bricks fall in and seat, one after another */
  drop(f: (i: Item) => boolean, each = 420, gap = 22, done?: () => void) {
    const L = this.items.filter(f); const os = [...new Set(L.map((i) => i.order))].sort((a, b) => a - b); const rank = new Map(os.map((o, i) => [o, i])); const m = new THREE.Matrix4(); if (!L.length || reduced()) { done?.(); return; }
    for (const l of this.lines.children) l.visible = false; this.animT0 = 0;
    this.anim = (t) => { let busy = false; for (const it of L) { const k = clamp((t - rank.get(it.order)! * gap) / each); const y = k <= 0 ? 0 : k < 0.72 ? (1 - Math.pow(k / 0.72, 2)) * 7 : Math.sin(((k - 0.72) / 0.28) * Math.PI) * 0.12; const s = k <= 0 ? 0 : Math.min(1, k * 6); m.makeScale(s, s, s).setPosition(it.base.x, it.base.y + y, it.base.z); it.mesh.setMatrixAt(it.i, m); it.mesh.instanceMatrix.needsUpdate = true; if (k < 1) busy = true; } if (!busy) { for (const l of this.lines.children) l.visible = true; done?.(); } return busy; };
    this.anim(0); this.touch();
  }
  assemble(ms = 2600, done?: () => void) { const n = Math.max(1, this.build.p.length); this.drop(() => true, 460, ms / n, done); }
  /** bricks lift away top-down (used before a new version lands) */
  lift(ms = 520, done?: () => void) { if (reduced()) { done?.(); return; } const N = this.build.p.length, m = new THREE.Matrix4(); this.animT0 = 0; this.anim = (t) => { let busy = false; for (const it of this.items) { const k = clamp((t - (1 - it.order / N) * ms * 0.6) / (ms * 0.4)), s = 1 - k * k; m.makeScale(s, s, s).setPosition(it.base.x, it.base.y + k * k * 6, it.base.z); it.mesh.setMatrixAt(it.i, m); it.mesh.instanceMatrix.needsUpdate = true; if (k < 1) busy = true; } if (!busy) done?.(); return busy; }; }
  spin(v = 0.25) { this.spinSpeed = reduced() ? 0 : v; }
  pass(k: number, jit: boolean) {
    const D = 90, dir = this.keyDir.clone(); const h2 = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; const a = h2(k + 1, 2), b = h2(k + 1, 3), q = h2(k + 1, 5), z = h2(k + 1, 7);
    if (jit) { const R = Math.sqrt(a) * 0.17, T = b * 6.283; dir.x += Math.cos(T) * R; dir.z += Math.sin(T) * R; dir.normalize(); const ph = Math.acos(Math.sqrt(1 - q * 0.74)), th = z * 6.283; this.sky.position.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)).multiplyScalar(D).add(this.center); this.sky.intensity = 1.75; this.hemi.intensity = 0.62; }
    else { this.sky.intensity = 0; this.hemi.intensity = 1.45; }
    this.sky.castShadow = jit; this.key.position.copy(this.center).addScaledVector(dir, D);
    const w = this.el.clientWidth || 2, h = this.el.clientHeight || 2, f = this.frameNow; if (jit) { this.cam.setViewOffset(w, h, (0.5 - f.cx) * w + a - 0.5, (0.5 - f.cy) * h + b - 0.5, w, h); }
    this.r.setRenderTarget(this.rtA); this.r.clear(); this.r.render(this.scene, this.cam);
    if (jit) this.cam.setViewOffset(w, h, (0.5 - f.cx) * w, (0.5 - f.cy) * h, w, h);
  }
  blit(k: number) { this.quad.material = this.mOut; this.mOut.uniforms.k.value = k; this.r.setRenderTarget(null); this.r.clear(); this.r.render(this.fs, this.fc); }
  acc(i: number) { const w = 1 / (i + 1); this.quad.material = this.mAcc; this.mAcc.uniforms.w.value = w; (this.mAcc as any).blendAlpha = w; this.r.setRenderTarget(this.rtB); if (i === 0) this.r.clear(); this.r.render(this.fs, this.fc); }
  last = 0;
  tick(t: number) {
    const dt = Math.min(50, t - (this.last || t)); this.last = t; const f = this.frameNow, g = this.frameTo; const gap = Math.abs(f.cx - g.cx) + Math.abs(f.cy - g.cy) + Math.abs(f.fill - g.fill);
    if (gap > 0.001) { const e = 1 - Math.exp(-dt / 110); f.cx += (g.cx - f.cx) * e; f.cy += (g.cy - f.cy) * e; f.fill += (g.fill - f.fill) * e; this.place(); }
    if (this.spinSpeed) { const s = new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(this.ctl.target)); s.theta += this.spinSpeed * dt / 1000; this.cam.position.copy(this.ctl.target).add(new THREE.Vector3().setFromSpherical(s)); this.touch(); }
    this.ctl.update(); if (this.anim) { if (!this.animT0) this.animT0 = t; if (!this.anim(t - this.animT0)) this.anim = null; this.touch(); }
    if (this.dirty) { this.pass(0, false); this.blit(0); this.dirty = false; this.n = 0; this.calm = 0; return; }
    if (++this.calm < 8 || this.n >= this.maxN) return;
    // the photo "develops" while nothing moves: soft area shadows and contact shade, then the loop goes quiet
    this.pass(this.n, true); this.acc(this.n); this.n++; if (this.n >= 10) { this.fade(); }
  }
  calm = 0;
  fade() { const k = clamp((this.n - 9) / Math.max(1, Math.min(16, this.maxN - 10))); this.pass(0, false); this.blit(k); }
  still(samples = 64) { for (let i = 0; i < samples; i++) { this.pass(i, true); this.acc(i); } this.blit(1); return this.r.domElement.toDataURL('image/png'); }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io?.disconnect(); this.ctl.dispose(); this.rtA.dispose(); this.rtB.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
}
(window as any).KitmiStage = { create: (el: HTMLElement, o: any) => { try { return new Stage(el, o); } catch (e) { console.warn('Kitmi stage needs WebGL', e); return null; } } };
