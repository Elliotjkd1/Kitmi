import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { COLOR_BY_ID } from '../engine/catalog';
import { layerOffsets, partHeight } from '../engine/heights';
import type { Placement } from '../engine/types';
import { VIEW_DIRS, type ViewName } from '../engine/view';
import { H, edgesFor, renderItems } from '../components/brickGeometry';

/**
 * The 3D bench: one canvas, one model, no framework. Port of redesign/source/stage.ts.
 * While something moves it draws plainly. When nothing has moved for about half a second it averages jittered samples into
 * soft shadows, then stops drawing altogether.
 */
type Placed = Placement & { yy: number }; // yy = bottom of the part in brick heights
interface Item { mesh: THREE.InstancedMesh; i: number; p: Placed; order: number; base: THREE.Vector3; color: THREE.Color }
/** Where the model sits: centre as fractions of the canvas, fill = share of the shorter side its sphere may take. */
export interface Frame { cx: number; cy: number; fill: number }
export interface StageOptions { samples?: number; dpr?: number; shadow?: number; interactive?: boolean; manual?: boolean; size?: [number, number] }

export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const INK = '#2B2456';
const MAX_PIXELS = 2_500_000;
/** How far the person may zoom, as a share of the fitted distance. */
const NEAREST = 0.45, FARTHEST = 1.6;
const FADE = new THREE.Color('#EFEDF9');

const quadVS = 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}';
// blends the plain frame into the averaged one, then neutral tone mapping and sRGB with premultiplied alpha
const outFS = `varying vec2 u; uniform sampler2D a; uniform sampler2D b; uniform float k;
vec3 neutral(vec3 c){float s=.8-.04,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float e=1.-s;float n=1.-e*e/(p+e-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec4 t=mix(texture2D(a,u),texture2D(b,u),k);float al=clamp(t.a,0.,1.);vec3 c=al>.0001?t.rgb/al:vec3(0.);c=enc(neutral(c));gl_FragColor=vec4(c*al,al);}`;
const accFS = 'varying vec2 u; uniform sampler2D a; uniform float w; void main(){vec4 t=texture2D(a,u);gl_FragColor=vec4(t.rgb,t.a)*w;}';

/** Low-discrepancy sequence for the jitter. */
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Stage {
  readonly el: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  onSelect: ((uid: string | null) => void) | null = null;
  /** Frames drawn so far; stays put once the picture has settled (checked by the browser QA). */
  draws = 0;

  private opt: StageOptions;
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 1, 800);
  private ctl: OrbitControls;
  private group = new THREE.Group();
  private lines = new THREE.Group();
  private ground: THREE.Mesh;
  private key = new THREE.DirectionalLight(0xfffaf0, 2.5);
  private sky = new THREE.DirectionalLight(0xffffff, 0);
  private hemi = new THREE.HemisphereLight(0xffffff, 0xcfc8f8, 1.35);
  private keyDir = new THREE.Vector3(0.5, 1, 0.42).normalize();
  private rtA: THREE.WebGLRenderTarget;
  private rtB: THREE.WebGLRenderTarget;
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private mOut: THREE.ShaderMaterial;
  private mAcc: THREE.ShaderMaterial;
  private items: Item[] = [];
  private count = 0;
  private center = new THREE.Vector3();
  private radius = 10;
  private frameTo: Frame = { cx: 0.5, cy: 0.5, fill: 0.8 };
  private frameNow: Frame = { cx: 0.5, cy: 0.5, fill: 0.8 };
  private n = 0;
  private maxN: number;
  private moved = 0; // when the picture last changed
  private size = '';
  private staleShadow = true;
  private dirty = true;
  private last = 0;
  private raf = 0;
  private anim: ((t: number) => boolean) | null = null;
  private animT0 = 0;
  private turn = 0;
  private spinSpeed = 0;
  private stepN: number | null = null;
  private sel: string | null = null;
  private visible = true;
  private dead = false;
  /** No graphics chip, or a very slow one: a plain, still picture so the rest of the page stays quick. */
  private slow = false;
  /** A card that keeps up only just: fewer pixels and a shorter develop. */
  private lite = false;
  private gaps: number[] = [];
  private judgeFrom = 0;
  private drew = false;
  private ro: ResizeObserver;
  private io: IntersectionObserver;

  /** Throws when WebGL is unavailable. */
  constructor(el: HTMLElement, opt: StageOptions = {}) {
    this.el = el; this.opt = opt; this.maxN = opt.samples ?? 36;
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.canvas = r.domElement;
    const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    this.slow = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''));
    r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; // drawn again only when bricks or lights moved, not while turning
    r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.setClearColor(0, 0);
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none';
    el.appendChild(this.canvas);

    if (!this.slow) {
      const pm = new THREE.PMREMGenerator(r);
      this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
      this.scene.environmentIntensity = 0.28;
      pm.dispose();
    }
    const map = this.slow ? 512 : opt.shadow ?? 1536;
    for (const l of [this.key, this.sky]) { l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; this.scene.add(l, l.target); }
    this.scene.add(this.hemi);
    // the bench itself is CSS; this only catches the shadow
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShadowMaterial({ color: '#3a2f8f', opacity: 0.42 }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = -0.01; this.ground.receiveShadow = true;
    // a line of no length: gets the outline shader ready with the first picture instead of on the first step
    const speck = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: INK }));
    this.scene.add(this.ground, this.group, this.lines, speck);

    const o = { type: THREE.HalfFloatType, samples: this.slow ? 0 : 4, colorSpace: THREE.LinearSRGBColorSpace };
    this.rtA = new THREE.WebGLRenderTarget(4, 4, o);
    this.rtB = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 0, depthBuffer: false, type: THREE.FloatType });
    this.mOut = new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: outFS, uniforms: { a: { value: this.rtA.texture }, b: { value: this.rtB.texture }, k: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.mAcc = new THREE.ShaderMaterial({
      vertexShader: quadVS, fragmentShader: accFS, uniforms: { a: { value: this.rtA.texture }, w: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor, blendAlpha: 1,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mOut); this.quad.frustumCulled = false; this.quadScene.add(this.quad);

    const c = this.ctl = new OrbitControls(this.cam, this.canvas);
    c.enableDamping = true; c.dampingFactor = 0.09; c.enablePan = false; c.enableZoom = false; c.minPolarAngle = 0.35; c.maxPolarAngle = 1.5; c.rotateSpeed = 0.8;
    c.addEventListener('change', () => this.touch());
    c.addEventListener('start', () => { this.spinSpeed = 0; this.turn++; }); // the person's hand wins over a camera move
    if (opt.interactive === false) { c.enabled = false; this.canvas.style.pointerEvents = 'none'; }

    let down: [number, number] | null = null;
    const ray = new THREE.Raycaster();
    this.canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointerup', (e) => {
      const d = down; down = null;
      if (!d || !this.onSelect || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return; // a drag, not a tap
      const b = this.canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.cam);
      const h = ray.intersectObjects(this.group.children, false).find((x) => x.instanceId !== undefined);
      this.onSelect(h ? (h.object.userData.uids as string[])[h.instanceId!] : null);
    });
    this.canvas.addEventListener('webglcontextrestored', () => this.touch());

    if (this.slow) this.goSlow();
    this.ro = new ResizeObserver(() => this.resize());
    this.io = new IntersectionObserver((x) => { this.visible = x[x.length - 1].isIntersecting; });
    if (!opt.manual) { this.ro.observe(el); this.io.observe(el); }
    this.resize();
    if (!opt.manual) {
      const loop = (t: number) => { if (this.dead) return; this.raf = requestAnimationFrame(loop); if (this.visible) this.tick(t); };
      this.raf = requestAnimationFrame(loop);
    }
  }

  // ------------------------------------------------------------------ camera and size

  private dims(): [number, number] { return this.opt.size ?? [this.el.clientWidth || 2, this.el.clientHeight || 2]; }
  private touch() { this.n = 0; this.dirty = true; }

  /** Sharp, but never more than about 2.5 million pixels: zooming the page out makes the canvas huge. */
  private ratio(w: number, h: number) {
    if (this.opt.dpr) return this.opt.dpr;
    const want = this.slow ? (this.opt.manual ? 1 : 0.75) : this.lite ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    return Math.min(want, Math.sqrt(MAX_PIXELS / (w * h)));
  }

  private resize() {
    const [w, h] = this.dims(), ratio = this.ratio(w, h), size = `${w} ${h} ${ratio}`;
    if (size === this.size) return;
    this.size = size;
    this.r.setPixelRatio(ratio); this.r.setSize(w, h, false);
    const v = this.r.getDrawingBufferSize(new THREE.Vector2());
    this.rtA.setSize(v.x, v.y); this.rtB.setSize(v.x, v.y);
    this.cam.aspect = w / h;
    this.place();
  }

  frame(f: Partial<Frame>, now = false) {
    this.frameTo = { ...this.frameTo, ...f };
    if (now || reducedMotion()) this.frameNow = { ...this.frameTo };
    this.place();
  }

  private place() {
    const [w, h] = this.dims(), f = this.frameNow;
    const half = Math.tan((this.cam.fov * Math.PI) / 360);
    const dist = this.radius / half / Math.max(0.05, (f.fill * Math.min(w, h * 1.25)) / h);
    const dir = this.cam.position.clone().sub(this.ctl.target);
    if (dir.lengthSq() < 0.01) dir.set(...VIEW_DIRS['three-quarter']);
    dir.normalize();
    this.ctl.target.copy(this.center);
    this.ctl.minDistance = dist * NEAREST; this.ctl.maxDistance = dist * FARTHEST;
    this.cam.position.copy(this.center).addScaledVector(dir, dist);
    this.cam.near = Math.max(0.5, dist * NEAREST - this.radius * 1.2); this.cam.far = dist * FARTHEST + 400;
    this.cam.setViewOffset(w, h, (0.5 - f.cx) * w, (0.5 - f.cy) * h, w, h);
    this.cam.updateProjectionMatrix();
    this.touch();
  }

  /** Point the camera from a named view. Uses the engine's directions, so the must-see check measures what people see. */
  setView(v: ViewName, smooth = true) {
    const d = new THREE.Vector3(...VIEW_DIRS[v]).normalize();
    const id = ++this.turn;
    if (!smooth || reducedMotion()) {
      this.cam.position.copy(this.ctl.target).addScaledVector(d, this.cam.position.distanceTo(this.ctl.target) || 50);
      this.ctl.update(); this.place();
      return;
    }
    this.place(); // also undoes any zoom
    const from = new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(this.ctl.target)), to = new THREE.Spherical().setFromVector3(d);
    const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    const t0 = performance.now();
    const go = () => {
      if (this.dead || id !== this.turn) return;
      const k = clamp((performance.now() - t0) / 620), e = 1 - Math.pow(1 - k, 3);
      const L = this.cam.position.distanceTo(this.ctl.target);
      this.cam.position.copy(this.ctl.target).add(new THREE.Vector3().setFromSpherical(new THREE.Spherical(L, from.phi + (to.phi - from.phi) * e, from.theta + turn * e)));
      this.touch();
      if (k < 1) requestAnimationFrame(go);
    };
    go();
  }

  /** Scroll to zoom, and whether a finger on the canvas may still scroll the page. */
  setInput({ zoom, pageScroll }: { zoom: boolean; pageScroll: boolean }) {
    this.ctl.enableZoom = zoom;
    this.canvas.style.touchAction = pageScroll ? 'pan-y' : 'none';
  }

  spin(v = 0.18) { this.spinSpeed = reducedMotion() || this.slow ? 0 : v; }

  private goSlow() {
    this.slow = true; this.maxN = 0; this.spinSpeed = 0;
    this.rtA.samples = 0; this.rtA.dispose();
  }
  setGround(on: boolean) { this.ground.visible = on; }

  // ------------------------------------------------------------------ model

  /**
   * Show a model. `view` turns the camera to it; leave it out to keep the current direction.
   * `only` draws one element of each special part (0 = the part itself, 1.. = its extras).
   */
  load(placements: Placement[], { view, only }: { view?: ViewName; only?: number } = {}) {
    for (const m of [...this.group.children] as THREE.InstancedMesh[]) { this.group.remove(m); (m.material as THREE.Material).dispose(); m.dispose(); }
    this.items = []; this.staleShadow = true; this.judgeFrom = performance.now() + 2500; this.sel = null; this.stepN = null; this.anim = null; this.count = placements.length;
    const yAt = layerOffsets(placements);
    const ps: Placed[] = placements.map((p) => ({ ...p, yy: yAt(p.y) }));
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity, top = 0;
    for (const p of ps) { a = Math.min(a, p.x); b = Math.max(b, p.x + p.w); c = Math.min(c, p.z); d = Math.max(d, p.z + p.d); top = Math.max(top, (p.yy + Math.max(1, partHeight(p))) * H); }
    if (!ps.length) { this.paint(); return; }
    const ox = -(a + b) / 2, oz = -(c + d) / 2;
    const order = new Map([...ps].sort((p, q) => p.step - q.step || p.yy - q.yy || p.x + p.z - q.x - q.z).map((p, i) => [p.uid, i]));
    const groups = new Map<string, { p: Placed; color: number; geometry: () => THREE.BufferGeometry }[]>();
    for (const p of ps) for (const it of only === undefined ? renderItems(p) : renderItems(p).slice(only, only + 1)) {
      const k = it.key + (COLOR_BY_ID[it.color]?.trans ? '|T' : '|O');
      let l = groups.get(k);
      if (!l) groups.set(k, l = []);
      l.push({ p, color: it.color, geometry: it.geometry });
    }
    for (const [k, l] of groups) {
      const clear = k.endsWith('|T');
      const m = new THREE.InstancedMesh(l[0].geometry(), new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0, transparent: clear, opacity: clear ? 0.42 : 1 }), l.length);
      m.castShadow = !clear; m.receiveShadow = true; m.frustumCulled = false; m.userData.uids = l.map((x) => x.p.uid);
      l.forEach(({ p, color }, i) => {
        const base = new THREE.Vector3(p.x + ox, p.yy * H, p.z + oz), col = new THREE.Color(COLOR_BY_ID[color]?.hex ?? '#999999');
        this.items.push({ mesh: m, i, p, order: order.get(p.uid)!, base, color: col });
        m.setMatrixAt(i, new THREE.Matrix4().setPosition(base)); m.setColorAt(i, col);
      });
      this.group.add(m);
    }
    this.center.set(0, top * 0.46, 0);
    this.radius = Math.hypot(b - a, top, d - c) / 2;
    const e = (this.radius + 3) * 1.15;
    for (const l of [this.key, this.sky]) {
      const s = l.shadow.camera; s.left = -e; s.right = e; s.top = e; s.bottom = -e; s.near = 1; s.far = 300; s.updateProjectionMatrix();
      l.target.position.copy(this.center); l.target.updateMatrixWorld();
    }
    if (view) this.setView(view, false); else this.place();
    this.paint();
  }

  /** Colours, visibility and outlines for the current step and selection. */
  private paint() {
    const s = this.stepN, m = new THREE.Matrix4(), touched = new Set<THREE.InstancedMesh>();
    for (const it of this.items) {
      const k = s == null || it.p.step <= s ? 1 : 0;
      it.mesh.setMatrixAt(it.i, m.makeScale(k, k, k).setPosition(it.base));
      const c = it.color.clone();
      if (s != null && it.p.step < s) c.lerp(FADE, 0.5);
      it.mesh.setColorAt(it.i, c);
      touched.add(it.mesh);
    }
    for (const x of touched) { x.instanceMatrix.needsUpdate = true; x.instanceColor!.needsUpdate = true; x.boundingSphere = null; } // measured again when something is clicked
    this.staleShadow = true;
    for (const l of [...this.lines.children] as THREE.LineSegments[]) { this.lines.remove(l); (l.material as THREE.Material).dispose(); }
    const done = new Set<string>();
    for (const it of this.items) {
      if (done.has(it.p.uid) || !(it.p.step === s || (it.p.uid === this.sel && (s == null || it.p.step <= s)))) continue;
      done.add(it.p.uid);
      const l = new THREE.LineSegments(edgesFor(it.p), new THREE.LineBasicMaterial({ color: INK }));
      l.position.copy(it.base); this.lines.add(l);
    }
    this.touch();
  }

  select(uid: string | null) { if (uid === this.sel) return; this.sel = uid; this.finish(); this.paint(); }

  setStep(n: number | null) {
    const prev = this.stepN;
    this.stepN = n; this.finish(); this.paint();
    if (n != null && prev != null && n === prev + 1) this.drop((it) => it.p.step === n, 340, 60);
  }

  // ------------------------------------------------------------------ motion

  private finish() { this.anim = null; }
  private run(f: (t: number) => boolean) { this.animT0 = 0; this.anim = f; f(0); this.touch(); }

  /** The chosen bricks fall in and seat, one after another. */
  private drop(which: (i: Item) => boolean, each: number, gap: number, done?: () => void) {
    const L = this.items.filter(which);
    if (!L.length || reducedMotion() || this.slow) {
      const m = new THREE.Matrix4(); // in case they were lifted away before
      for (const it of L) { it.mesh.setMatrixAt(it.i, m.makeTranslation(it.base.x, it.base.y, it.base.z)); it.mesh.instanceMatrix.needsUpdate = true; }
      this.staleShadow = true; this.touch(); done?.(); return;
    }
    const rank = new Map([...new Set(L.map((i) => i.order))].sort((a, b) => a - b).map((o, i) => [o, i]));
    const m = new THREE.Matrix4();
    for (const l of this.lines.children) l.visible = false;
    this.run((t) => {
      let busy = false;
      for (const it of L) {
        const k = clamp((t - rank.get(it.order)! * gap) / each);
        const y = k <= 0 ? 0 : k < 0.72 ? (1 - Math.pow(k / 0.72, 2)) * 7 : Math.sin(((k - 0.72) / 0.28) * Math.PI) * 0.12;
        const s = k <= 0 ? 0 : Math.min(1, k * 6);
        it.mesh.setMatrixAt(it.i, m.makeScale(s, s, s).setPosition(it.base.x, it.base.y + y, it.base.z));
        it.mesh.instanceMatrix.needsUpdate = true;
        if (k < 1) busy = true;
      }
      if (!busy) { for (const l of this.lines.children) l.visible = true; done?.(); }
      return busy;
    });
  }

  /** Bricks drop in real step order. */
  assemble(ms = 1700, done?: () => void) { this.drop(() => true, 460, ms / Math.max(1, this.count), done); }

  /** Bricks lift away, top first. The model stays hidden until the next load or assemble. */
  lift(ms = 480, done?: () => void) {
    if (reducedMotion() || this.slow || !this.items.length) { done?.(); return; }
    const N = this.count, m = new THREE.Matrix4();
    for (const l of this.lines.children) l.visible = false;
    this.run((t) => {
      let busy = false;
      for (const it of this.items) {
        const k = clamp((t - (1 - it.order / N) * ms * 0.6) / (ms * 0.4)), s = 1 - k * k;
        it.mesh.setMatrixAt(it.i, m.makeScale(s, s, s).setPosition(it.base.x, it.base.y + k * k * 6, it.base.z));
        it.mesh.instanceMatrix.needsUpdate = true;
        if (k < 1) busy = true;
      }
      if (!busy) done?.();
      return busy;
    });
  }

  // ------------------------------------------------------------------ drawing

  private pass(k: number, jitter: boolean) {
    this.draws++;
    const D = 90, dir = this.keyDir.clone(), a = halton(k + 1, 2), b = halton(k + 1, 3);
    if (jitter) {
      const R = Math.sqrt(a) * 0.17, T = b * 6.283;
      dir.x += Math.cos(T) * R; dir.z += Math.sin(T) * R; dir.normalize();
      const ph = Math.acos(Math.sqrt(1 - halton(k + 1, 5) * 0.74)), th = halton(k + 1, 7) * 6.283;
      this.sky.position.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)).multiplyScalar(D).add(this.center);
      this.sky.intensity = 1.75; this.hemi.intensity = 0.62;
    } else { this.sky.intensity = 0; this.hemi.intensity = 1.45; }
    this.sky.castShadow = jitter;
    this.r.shadowMap.needsUpdate = jitter || this.staleShadow; this.staleShadow = jitter;
    this.key.position.copy(this.center).addScaledVector(dir, D);
    const [w, h] = this.dims(), f = this.frameNow, x = (0.5 - f.cx) * w, y = (0.5 - f.cy) * h;
    if (jitter) this.cam.setViewOffset(w, h, x + a - 0.5, y + b - 0.5, w, h);
    this.r.setRenderTarget(this.rtA); this.r.clear(); this.r.render(this.scene, this.cam);
    if (jitter) this.cam.setViewOffset(w, h, x, y, w, h);
  }
  private blit(k: number) { this.quad.material = this.mOut; this.mOut.uniforms.k.value = k; this.r.setRenderTarget(null); this.r.clear(); this.r.render(this.quadScene, this.quadCam); }
  private accumulate(i: number) {
    const w = 1 / (i + 1);
    this.quad.material = this.mAcc; this.mAcc.uniforms.w.value = w; this.mAcc.blendAlpha = w;
    this.r.setRenderTarget(this.rtB); if (i === 0) this.r.clear(); this.r.render(this.quadScene, this.quadCam);
  }

  private tick(t: number) {
    const gap = t - (this.last || t), dt = Math.min(50, gap); this.last = t;
    // the last 12 drawn frames: four long ones mean a slow card (they come in bursts); one is only a hidden tab or a load
    // only frames drawn one after another say how fast the card is, and not while a new model is still being worked out
    if (!this.drew || performance.now() < this.judgeFrom) this.gaps = [];
    else if (!this.slow) {
      this.gaps.push(gap); if (this.gaps.length > 12) this.gaps.shift();
      if (this.gaps.filter((x) => x > 150).length >= 4) { this.goSlow(); this.resize(); }
      else if (!this.lite && this.gaps.length === 12 && [...this.gaps].sort((a, b) => a - b)[6] > 40) { this.lite = true; this.maxN = Math.min(this.maxN, 16); this.gaps = []; this.resize(); }
    }
    this.drew = false;
    const f = this.frameNow, g = this.frameTo;
    if (Math.abs(f.cx - g.cx) + Math.abs(f.cy - g.cy) + Math.abs(f.fill - g.fill) > 0.001) {
      const e = 1 - Math.exp(-dt / 110);
      f.cx += (g.cx - f.cx) * e; f.cy += (g.cy - f.cy) * e; f.fill += (g.fill - f.fill) * e;
      this.place();
    }
    if (this.spinSpeed) {
      const s = new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(this.ctl.target));
      s.theta += (this.spinSpeed * dt) / 1000;
      this.cam.position.copy(this.ctl.target).add(new THREE.Vector3().setFromSpherical(s));
      this.touch();
    }
    this.ctl.update();
    if (this.anim) { this.animT0 ||= t; const run = this.anim; if (!run(t - this.animT0) && this.anim === run) this.anim = null; this.staleShadow = true; this.touch(); }
    if (this.dirty) { this.drew = true; this.pass(0, false); this.blit(0); this.dirty = false; this.n = 0; this.moved = t; return; }
    if (t - this.moved < 450 || this.n >= this.maxN) return;
    // the photo "develops" while nothing moves: soft area shadows and contact shade, then the loop goes quiet
    this.drew = true;
    this.pass(this.n, true); this.accumulate(this.n); this.n++;
    if (this.n < 10) return;
    const k = clamp((this.n - 9) / Math.max(1, Math.min(16, this.maxN - 10)));
    if (k < 1) this.pass(0, false); // still blending with the plain picture
    this.blit(k);
  }

  /** A finished picture with a transparent background, drawn now. */
  still(samples = 24): Promise<Blob | null> {
    if (this.slow) samples = 4;
    for (let i = 0; i < samples; i++) { this.pass(i, true); this.accumulate(i); }
    this.blit(1);
    return new Promise((res) => this.canvas.toBlob(res, 'image/webp', 0.86));
  }

  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); this.ctl.dispose();
    for (const m of this.group.children as THREE.InstancedMesh[]) { (m.material as THREE.Material).dispose(); m.dispose(); }
    this.scene.environment?.dispose(); this.rtA.dispose(); this.rtB.dispose(); this.mOut.dispose(); this.mAcc.dispose();
    this.r.dispose(); this.r.forceContextLoss(); this.canvas.remove();
  }
}
