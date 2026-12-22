import { useEffect, useImperativeHandle, useMemo, useRef, type CSSProperties, type Ref } from 'react';
import type { Placement } from '../engine/types';
import type { ViewName } from '../engine/view';
import { Stage as Engine, type Frame } from '../stage/stage';

export interface StageHandle {
  assemble: (ms?: number, done?: () => void) => void;
  lift: (ms?: number, done?: () => void) => void;
}

export interface StageProps {
  placements: Placement[];
  step?: number | null; // show bricks up to this step, outlining the step itself
  selected?: string | null;
  onSelect?: (uid: string | null) => void;
  autoRotate?: boolean;
  spin?: number; // radians a second when autoRotate is on
  resetSignal?: number;
  view?: ViewName; // opening camera; the engine's visibility check uses the same direction
  frame: Frame;
  zoom?: boolean;
  onReady?: (ok: boolean) => void; // false: no WebGL here
  label: string;
  style?: CSSProperties;
  ref?: Ref<StageHandle>;
}

/** Same bricks in the same places? Then the model does not need to be loaded again (a price change, say). */
const signature = (ps: Placement[]) => ps.map((p) => `${p.uid},${p.part},${p.color},${p.color2 ?? ''},${p.x},${p.y},${p.z},${p.w},${p.facing ?? ''},${p.step}`).join(';');
const extent = (ps: Placement[]) => {
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity, y = 0;
  for (const p of ps) { a = Math.min(a, p.x); b = Math.max(b, p.x + p.w); c = Math.min(c, p.z); d = Math.max(d, p.z + p.d); y = Math.max(y, p.y); }
  return [a, b, c, d, y].join();
};

/** React wrapper for the 3D bench. */
export function Stage({ placements, step = null, selected = null, onSelect, autoRotate = false, spin = 0.18, resetSignal = 0, view = 'three-quarter', frame, zoom = false, onReady, label, style, ref }: StageProps) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const shown = useRef({ extent: '', view: '' as string, frame: false });
  const cb = useRef({ onSelect, onReady });
  useEffect(() => { cb.current = { onSelect, onReady }; });
  const sig = useMemo(() => signature(placements), [placements]);

  useEffect(() => {
    let s: Engine | null = null;
    try { s = new Engine(host.current!); } catch { /* no WebGL */ }
    engine.current = s;
    shown.current = { extent: '', view: '', frame: false }; // a fresh canvas needs a camera (StrictMode mounts twice)
    if (s) s.onSelect = (uid) => cb.current.onSelect?.(uid);
    if (import.meta.env.DEV) (window as unknown as { __kitmiStage: unknown }).__kitmiStage = s;
    cb.current.onReady?.(!!s);
    return () => { s?.dispose(); engine.current = null; };
  }, []);

  useEffect(() => { engine.current?.setInput({ zoom, pageScroll: !zoom }); }, [zoom]);
  useEffect(() => { engine.current?.frame({ cx: frame.cx, cy: frame.cy, fill: frame.fill }, !shown.current.frame); shown.current.frame = true; }, [frame.cx, frame.cy, frame.fill]);

  useEffect(() => {
    const s = engine.current;
    if (!s) return;
    // keep the person's camera when the model keeps its size (re-cut for their bricks, new colours)
    const size = extent(placements), same = size === shown.current.extent && view === shown.current.view;
    s.load(placements, { view: same ? undefined : view });
    shown.current.extent = size; shown.current.view = view;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for placements; the view has its own effect
  }, [sig]);
  useEffect(() => { if (view !== shown.current.view) { shown.current.view = view; engine.current?.setView(view); } }, [view]);
  useEffect(() => { if (resetSignal) engine.current?.setView(view); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [resetSignal]);
  useEffect(() => { engine.current?.setStep(step); }, [step, sig]);
  useEffect(() => { engine.current?.select(selected); }, [selected, sig]);
  useEffect(() => { engine.current?.spin(autoRotate ? spin : 0); }, [autoRotate, spin, sig]);

  useImperativeHandle(ref, () => ({
    assemble: (ms, done) => (engine.current ? engine.current.assemble(ms, done) : done?.()),
    lift: (ms, done) => (engine.current ? engine.current.lift(ms, done) : done?.()),
  }), []);

  return <div ref={host} className="k-stage" role="img" aria-label={label} style={style} />;
}
