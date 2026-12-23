import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Header from '../components/Header';
import { viewOf } from '../engine/view';
import { IDEAS, IDEAS_DESIGNER, buildIdea, type Idea } from '../lib/ideas';
import { versionPicture } from '../lib/pictures';
import { go, type Page } from '../lib/route';
import { useAi } from '../lib/useAi';
import { useNarrow } from '../lib/useMedia';
import { PENDING_PROMPT_KEY } from '../lib/util';
import { reducedMotion } from '../stage/stage';
import { useStore } from '../state/store';
import { useDesigner } from '../state/useDesigner';
import { Stage, type StageHandle } from '../ui';
import HomeBelow from './HomeBelow';
import HomeTop from './HomeTop';
import Review from './Review';
import { Making, StuckScreen } from './Making';
import StudioView, { type DrawerId } from './StudioView';

const HOME = [{ cx: 0.72, cy: 0.46, fill: 0.72, hz: '58%' }, { cx: 0.5, cy: 0.57, fill: 0.9, hz: '61%' }];
const HOME_TYPING = { cx: 0.5, cy: 0.515, fill: 0.72, hz: '61%' }; // phones: a long idea and its pieces need the bench
const MAKING = [{ cx: 0.5, cy: 0.42, fill: 0.5, hz: '25%' }, { cx: 0.5, cy: 0.42, fill: 0.5, hz: '24%' }];
const CHANGING = [{ cx: 0.5, cy: 0.385, fill: 0.38, hz: '43%' }, { cx: 0.5, cy: 0.35, fill: 0.62, hz: '42%' }];
const STUDIO = [{ cx: 0.52, cy: 0.4, fill: 0.6, hz: '43%' }, { cx: 0.45, cy: 0.52, fill: 0.92, hz: '56%' }];
const DRAWER = [{ cx: 0.5, cy: 0.285, fill: 0.37, hz: '34%' }, { cx: 0.42, cy: 0.29, fill: 0.5, hz: '31%' }];

/**
 * Home, designing and the studio are one room: one bench, one 3D stage. It stays mounted while other pages are open,
 * so the model is never reloaded and a design in progress keeps going.
 */
export default function Room({ page }: { page: Page }) {
  const home = page === 'home', studio = page === 'studio';
  const narrow = useNarrow(), n = narrow ? 1 : 0;
  const { state, dispatch } = useStore();
  const d = useDesigner();
  const { project, result, work, stuck, intent } = d;
  const { model } = useAi();
  const stage = useRef<StageHandle>(null);
  const prompt = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);

  // ---- Home
  const [idea, setIdea] = useState(IDEAS[0]);
  const [text, setText] = useState('');
  const example = buildIdea(idea);
  const pick = (i: Idea) => {
    setText(i.prompt); setTurning(false);
    if (i.id === idea.id) stage.current?.assemble(1700, () => setTurning(true)); else stage.current?.lift(420, () => setIdea(i));
  };
  const toTop = () => { window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); prompt.current?.querySelector('textarea')?.focus({ preventScroll: true }); };

  // ---- studio
  const [drawer, setDrawer] = useState<DrawerId | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({}); // half-typed changes, one per build
  const edit = drafts[project?.id ?? ''] ?? '';
  const setEdit = (t: string) => { setStoppedOn(null); if (project) setDrafts((all) => ({ ...all, [project.id]: t })); };
  const [stoppedOn, setStoppedOn] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ of: unknown; uid: string | null }>({ of: null, uid: null });
  const [cornerFor, setCornerFor] = useState<unknown>(null); // looking from the corner although the design opens elsewhere
  const [resets, setResets] = useState(0);
  const [turning, setTurning] = useState(false);
  const [openId, setOpenId] = useState(project?.id);
  if (openId !== project?.id) { setOpenId(project?.id); setDrawer(null); setStep(null); setDone(false); setStoppedOn(null); }

  const making = studio && !!work && work.projectId === project?.id;
  const changing = making && !!work?.change && !!result; // the build stays on the bench until the new one is ready
  const halted = studio && !making ? stuck : null;
  const reviewing = studio && !making && !halted && !!d.pending;
  const shown = studio ? (making || halted || reviewing ? null : result) : null;
  const placements = home || !result ? example.placements : result.placements;
  const planView = home || !result ? 'three-quarter' : viewOf(result.intent.script.plan?.view);
  const view = cornerFor === placements ? 'three-quarter' : planView;
  const at = step === null || !shown ? null : Math.min(step, shown.steps.length);
  const selected = shown && picked.of === placements ? placements.find((p) => p.uid === picked.uid && (at === null || p.step <= at)) ?? null : null;

  /** Closing a drawer always leads back to the whole build, seen from its opening side. */
  const wholeBuild = () => { setCornerFor(null); setResets((x) => x + 1); };
  const toStep = (s: number | null) => { if (s === null && (drawer || step !== null)) wholeBuild(); setStep(s); setDone(false); setTurning(false); setPicked({ of: null, uid: null }); setDrawer(s === null ? null : 'steps'); };
  const toDrawer = (x: DrawerId | null) => { if (x === 'steps') { toStep(at ?? 1); return; } if (!x) wholeBuild(); setDrawer(x); setStep(null); setDone(false); setTurning(false); setPicked({ of: null, uid: null }); };
  const ask = (t: string) => { if (!t.trim() || work) return; toStep(null); setEdit(''); void d.send(t); };
  const finish = () => { setDrawer(null); setStep(null); setDone(true); setPicked({ of: null, uid: null }); stage.current?.assemble(600, () => setTurning(true)); };

  // the idea typed on Home arrives here; with nothing to show, the studio leads back Home
  const handed = useRef(false);
  useEffect(() => {
    if (project || work) handed.current = false;
    if (!studio || work) return;
    const p = sessionStorage.getItem(PENDING_PROMPT_KEY);
    if (p) { sessionStorage.removeItem(PENDING_PROMPT_KEY); handed.current = true; setText(''); void d.send(p, { fresh: true }); }
    else if (!project && !handed.current) go('');
  }, [studio, project, work, d]);

  // a model that was not on the bench before drops in, brick by brick
  const entry = home ? `home ${idea.id}` : shown && project ? `${project.id} ${d.arrivals}` : '';
  const entered = useRef('');
  useEffect(() => {
    if (!entry || entered.current === entry) return;
    entered.current = entry;
    stage.current?.assemble(1700, () => { if (entry.startsWith('home')) setTurning(true); });
  }, [entry]);

  const g = home ? (narrow && text.trim() ? HOME_TYPING : HOME[n]) : changing ? CHANGING[n] : !shown ? MAKING[n] : drawer ? DRAWER[n] : STUDIO[n];
  const onBench = home || !!shown || changing;
  const title = home ? example.intent.title : project?.name ?? '';
  const version = project?.versions[project.versions.length - 1]?.id;
  return (
    <>
      <div className={`k-roomy ${home ? 'is-home' : ''}`} hidden={!home && !studio}>
        <div className="k-bench" style={{ top: g.hz }} />
        <Stage ref={stage} placements={placements} frame={g} view={view} resetSignal={resets} step={at} selected={selected?.uid ?? null} zoom={!!shown} onSelect={shown ? (uid) => setPicked({ of: placements, uid }) : undefined}
          autoRotate={turning && (home || done)} spin={done && !home ? 0.35 : 0.18} onReady={(ok) => setFlat(!ok)} label={`${title}, a brick model. Drag to turn it.`} style={{ opacity: onBench ? 1 : 0, pointerEvents: home || shown ? undefined : 'none' }} />
        {flat && onBench && <Still home={home ? idea.picture : undefined} version={home ? undefined : version} alt={title} style={{ position: 'absolute', left: `${g.cx * 100}%`, top: `${g.cy * 100}%`, transform: 'translate(-50%,-50%)', height: `${g.fill * (narrow ? 66 : 112)}%`, maxWidth: narrow ? '100%' : 'none', objectFit: 'contain' }} />}
        <Header page={page} />
        {home && <HomeTop text={text} setText={setText} busy={!!work} narrow={narrow} promptRef={prompt} credit={`${title}, designed by ${IDEAS_DESIGNER}`}
          onIdea={() => pick(IDEAS[(IDEAS.indexOf(idea) + 1) % IDEAS.length])} onBuild={() => { sessionStorage.setItem(PENDING_PROMPT_KEY, text.trim()); go('studio'); }} />}
        {making && work && <Making work={work} designer={model?.short ?? 'The designer'} narrow={narrow} onStop={() => { if (work.change) { setEdit(work.request); setStoppedOn(work.projectId); } }} />}
        {halted && project && <StuckScreen stuck={halted} hasBuild={!!project.versions.length} narrow={narrow} onDesigner={() => go('about')}
          onRetry={() => void d.send(halted.request, { into: project.id, again: true })}
          onBack={() => { if (project.versions.length) { setEdit(halted.request); d.dismiss(); } else { setText(halted.request); go(''); } }} />}
        {reviewing && project && d.pending && (d.after && result && version ? <Review key={d.pending.id} request={d.pending.request} before={result} after={d.after} beforeId={version} afterId={d.pending.id} onKeep={d.keep} onBack={() => setEdit(d.turnDown())} />
          : <main style={{ position: 'relative', zIndex: 2, flex: 1, display: 'grid', placeItems: 'center' }}><p role="status">Getting your change ready to compare.</p></main>)}
        {shown && project && intent && <StudioView result={shown} project={project} intent={intent} narrow={narrow} drawer={drawer} setDrawer={toDrawer} step={at} setStep={toStep} done={done} onFinish={finish} onNew={() => { setText(''); go(''); }}
          selected={selected} onSelect={(uid) => setPicked({ of: placements, uid })} edit={edit} setEdit={setEdit} stopped={stoppedOn === project.id} onAsk={ask} waitFor={work ? state.projects.find((p) => p.id === work.projectId) ?? null : null} onWatch={(id) => dispatch({ type: 'open', id })} onApply={d.apply} onUndo={d.canUndo ? () => stage.current?.lift(300, d.undo) : undefined} onRestore={(i) => stage.current?.lift(420, () => d.restore(i))}
          planView={planView} view={view} onReset={() => setResets((x) => x + 1)} onOtherView={() => setCornerFor(view === 'three-quarter' ? null : placements)} />}
      </div>
      {home && <HomeBelow onPick={(i) => { pick(i); toTop(); }} onTop={toTop} />}
    </>
  );
}

/** Without WebGL: the last picture of the build, or a line that says why there is none. */
function Still({ home, version, alt, style }: { home?: string; version?: string; alt: string; style: CSSProperties }) {
  const [found, setFound] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => { if (version) void versionPicture(version).then((url) => { if (url) setFound({ id: version, url }); }); }, [version]);
  const src = home ?? (found && found.id === version ? found.url : null);
  return src ? <img src={src} alt={alt} style={style} />
    : <p className="k-note" style={{ ...style, height: 'auto', maxWidth: 320, zIndex: 1 }}>3D is not available in this browser. The pieces, steps and price still work.</p>;
}
