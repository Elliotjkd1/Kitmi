import { useEffect, useMemo, useRef, useState } from 'react';
import { colorName, partName } from '../engine/catalog';
import type { DesignResult } from '../engine/generate';
import type { DesignIntent, Placement } from '../engine/types';
import type { ViewName } from '../engine/view';
import { blocker, defaultProduct, factsLine, findPiece, getItNote, have, type Product } from '../lib/facts';
import { displayName } from '../lib/names';
import { warmPieces } from '../lib/pictures';
import { effectiveStock } from '../engine/inventory';
import { useStore, type Project } from '../state/store';
import { STOPPED } from '../state/useDesigner';
import { Button, Drawer, DrawerFronts, Piece, Prompt, Stack } from '../ui';
import GetIt from './drawers/GetIt';
import Pieces from './drawers/Pieces';
import Steps from './drawers/Steps';
import Story from './drawers/Story';
import Tweak from './drawers/Tweak';
import OrderModal from './OrderModal';

export type DrawerId = 'steps' | 'pieces' | 'price' | 'tweak' | 'story';
const LABEL: Record<DrawerId, string> = { steps: 'Steps', pieces: 'Pieces', price: 'Get it', tweak: 'Tweak', story: 'Story' };
const IDEAS = ['Add more detail', 'Make it taller', 'Make it smaller', 'Make it cheaper'];

export interface StudioProps {
  result: DesignResult; project: Project; intent: DesignIntent; narrow: boolean;
  drawer: DrawerId | null; setDrawer: (d: DrawerId | null) => void;
  step: number | null; setStep: (n: number | null) => void;
  done: boolean; onFinish: () => void; onNew: () => void;
  selected: Placement | null; onSelect: (uid: string | null) => void;
  stopped: boolean; // the person just stopped a change
  edit: string; setEdit: (t: string) => void; onAsk: (text: string) => void;
  waitFor: Project | null; onWatch: (id: string) => void; // another build the designer is busy with
  onApply: (i: DesignIntent, label: string) => void; onRestore: (i: DesignIntent) => void;
  onUndo?: () => void; // absent: nothing to undo
  planView: ViewName; view: ViewName; onReset: () => void; onOtherView: () => void;
}

/** Everything around the build while it stands on the bench: facts, the stack, the change line and the drawers. */
export default function StudioView(p: StudioProps) {
  const { result, project, drawer, setDrawer, step, setStep, narrow, selected } = p;
  const steps = result.steps.length, at = step ?? steps, stop = blocker(result), wobbly = result.validation.stabilityEstimate === 'poor';
  const [picked, setPicked] = useState<{ mode: string; product: Product } | null>(null); // a choice holds until the bricks change hands
  const [ordering, setOrdering] = useState(false);
  const { state: { inventory } } = useStore();
  const boxed = useMemo(() => effectiveStock(inventory).size > 0, [inventory]);
  let product = picked?.mode === result.intent.mode ? picked.product : defaultProduct(result);
  if (product === 'missing' && !result.quotes.missing.pieces) product = 'digital';
  if (product === 'missing' && boxed && result.intent.mode === 'market') product = 'kit'; // that price would ignore the bricks in the box

  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (document.activeElement === document.body) title.current?.focus({ preventScroll: true }); }, [p.done]); // the screen before took the focus with it
  const box = useRef<HTMLDivElement>(null);
  const close = () => { box.current?.querySelector<HTMLElement>(`.k-dfront[aria-expanded=true]`)?.focus({ preventScroll: true }); setDrawer(null); };
  useEffect(() => {
    if (!drawer || ordering) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) close(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  useEffect(() => warmPieces(result.bom), [result.bom]);
  const mine = have(result);
  const fronts = [
    { id: 'steps' as const, title: 'Steps', note: `${steps}, one at a time` },
    { id: 'pieces' as const, title: 'Pieces', note: mine ? `You have ${mine} of ${result.pieces}` : `${result.pieces} in ${result.bom.length} kinds` },
    { id: 'price' as const, title: 'Get it', note: getItNote(result) },
    { id: 'tweak' as const, title: 'Tweak', note: 'Colors, size, finish' },
  ];
  const height = narrow ? '50vh' : '340px'; // the same for all, so moving between them moves nothing else
  const infeasible = !stop && result.status === 'infeasible';
  return (
    <main ref={box} style={{ position: 'relative', zIndex: 2, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', pointerEvents: 'none' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', justifyContent: 'space-between', gap: 16, padding: '4px clamp(14px,3vw,40px) 16px' }}>
        <div style={{ maxWidth: 380, pointerEvents: 'auto', alignSelf: 'flex-start' }}>
          {p.done ? (
            <>
              <h1 ref={title} tabIndex={-1} className="k-d2" style={{ outline: 'none' }}>You built it!</h1>
              <p style={{ marginTop: 10 }}>{result.pieces} pieces, one by one. Put it somewhere everyone can see it.</p>
              <div className="k-row k-wrap" style={{ marginTop: 16 }}><Button tone="go" onClick={p.onNew}>Build something else</Button><button type="button" className="k-link" onClick={() => setStep(1)}>Start over</button></div>
            </>
          ) : (
            <>
              {/* on a phone with a drawer open, the picked brick takes the title's place so the model stays clear */}
              <h1 ref={title} tabIndex={-1} className={narrow && drawer && selected ? 'k-sr' : undefined} style={{ font: '800 clamp(28px,3.4vw,46px)/1 var(--display)', letterSpacing: '-.02em', textWrap: 'balance', overflowWrap: 'anywhere', outline: 'none' }}>{project.name}</h1>
              {!(narrow && drawer) && <p data-testid="facts" style={{ marginTop: 10, fontWeight: 500 }}>{factsLine(result)}</p>}
              {!stop && !drawer && (
                <>
                  {infeasible && <div className="k-note warn" style={{ marginTop: 14 }} role="status"><b>Not everything fits yet</b><br />{!narrow && <><span className="k-sm">{result.messages[0]}</span><br /></>}<button type="button" className="k-link" style={{ padding: 0 }} onClick={() => setDrawer('price')}>See other ways</button>{narrow && <><br /><button type="button" className="k-link" style={{ padding: 0 }} onClick={() => setDrawer('story')}>Story and versions</button></>}</div>}
                  <div style={{ marginTop: 14 }}><Button tone="go" size="lg" onClick={() => setStep(1)}>Start building</Button></div>
                  {/* phones: keep the model clear of text; the checks are also in the Story */}
                  {!(narrow && infeasible && !wobbly) && <button type="button" className="k-link" style={wobbly ? { color: 'var(--warn)', textDecorationColor: 'currentColor' } : undefined} onClick={() => setDrawer('story')}>{wobbly ? 'Checked: may be wobbly' : 'Checked: every piece connects'}</button>}
                </>
              )}
              {stop && !(narrow && drawer) && (
                <>
                  <div className="k-note warn" style={{ marginTop: 14 }} role="status"><b>{stop.title}</b><br />{stop.text}</div>
                  <div style={{ marginTop: 12 }}><Button tone="go" size="lg" disabled={!!p.waitFor} onClick={() => p.onAsk(stop.request)}>{stop.action}</Button></div>
                  <button type="button" className="k-link" onClick={() => setDrawer('story')}>Story and versions</button>
                </>
              )}
            </>
          )}
          {selected && (
            <div role="status" data-testid="brick" className="k-row" style={{ marginTop: narrow && drawer ? 0 : 12, background: '#fff', padding: '10px 14px 10px 10px', borderRadius: 6, boxShadow: '0 5px 0 var(--peri-200)', maxWidth: 320 }}>
              <Piece part={selected.part} color={selected.color} />
              <span className="k-sm"><b>{partName(selected.part)}</b><br />{colorName(selected.color)}, step {selected.step}{result.intent.mode !== 'market' && (selected.source === 'owned' ? ', yours' : ', to buy')}{selected.substitutedFrom !== undefined && `, instead of ${colorName(selected.substitutedFrom)}`}<br /><span className="k-mut">{selected.feature.replace(/^\w+\d:/, '')}</span></span>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12, pointerEvents: 'auto', minHeight: 0, flex: 'none' }}>
          <div className="k-row" style={{ gap: 10 }}>
            {p.planView !== 'three-quarter' && <Button size="s" onClick={p.onOtherView}>{p.view !== 'three-quarter' ? 'Corner view' : { top: 'Top view', front: 'Front view', side: 'Side view', 'three-quarter': '' }[p.planView]}</Button>}
            {p.onUndo && !drawer && !p.done && <Button size="s" onClick={p.onUndo}>{narrow ? 'Undo' : 'Undo last change'}</Button>}
            {(drawer || step !== null) && !narrow && <Button size="s" onClick={close}>Whole build</Button>}
            <Button size="s" aria-label="Reset view" onClick={p.onReset}><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10a6 6 0 1 1 2 4.5M4 16v-3.500h3.500" /></svg><b className="k-hide-s">Reset view</b></Button>
          </div>
          <div style={{ flex: 1, minHeight: 80, maxHeight: 330, display: 'flex', gap: 12, alignItems: 'stretch' }}>
            <div style={{ alignSelf: 'center', textAlign: 'right' }} className="k-hide-s"><span className="k-num" style={{ fontSize: 34, lineHeight: 1 }}>{at}</span><br /><span className="k-sm">{step === null ? 'steps' : `of ${steps}`}</span></div>
            <Stack steps={steps} value={step} onChange={setStep} />
          </div>
        </div>
      </div>
      {!drawer && (
        <div style={{ pointerEvents: 'auto', padding: '0 clamp(12px,3vw,40px) 18px' }}>
          <Prompt id="change" label="What should change?" value={p.edit} onChange={p.setEdit} onSubmit={() => p.onAsk(p.edit)} action="Change it" tone="dark" busy={!!p.waitFor} style={{ maxWidth: 820, margin: '0 auto' }}
            placeholder={narrow ? 'Add more detail' : 'What should change? Say it like you would to a friend'} />
          {p.stopped && <p role="status" className="k-sm" style={{ textAlign: 'center', marginTop: 8 }}>{STOPPED}</p>}
          {p.waitFor ? <p role="status" className="k-sm" style={{ textAlign: 'center', marginTop: narrow ? 0 : 6, overflowWrap: 'anywhere' }}>Kitmi is still working on “{displayName(p.waitFor)}”.{!narrow && ' You can change this one after that.'} <button type="button" className="k-link" style={{ color: 'var(--ink)', textDecorationColor: 'var(--peri-500)' }} onClick={() => p.onWatch(p.waitFor!.id)}>Watch it</button></p>
          : <div className="k-row k-wrap k-hide-s" style={{ justifyContent: 'center', gap: 6, marginTop: 10 }}>{IDEAS.map((t) => <button type="button" key={t} className="k-slot" onClick={() => p.onAsk(t)}>{t}</button>)}</div>}
        </div>
      )}
      <div className="k-lip" style={{ flex: 'none' }} />
      <DrawerFronts fronts={fronts} open={drawer} onToggle={(d) => (drawer === d ? setDrawer(null) : setDrawer(d))} />
      {drawer && (
        <Drawer id={drawer} label={LABEL[drawer]} height={height} onClose={close}>
          {drawer === 'steps' ? <Steps result={result} step={at} name={project.name} onStep={setStep} onFinish={p.onFinish} />
            : drawer === 'pieces' ? <Pieces result={result} name={project.name} picked={selected ? `${selected.part}|${selected.color}` : null} onPick={(part, color) => p.onSelect(findPiece(result.placements, part, color)?.uid ?? null)} />
            : drawer === 'price' ? <GetIt result={result} name={project.name} boxed={boxed} product={product} setProduct={(x) => setPicked({ mode: result.intent.mode, product: x })} onApply={p.onApply} onOrder={() => setOrdering(true)} />
            : drawer === 'tweak' ? <Tweak result={result} intent={p.intent} boxed={boxed} busy={!!p.waitFor} onChange={p.onApply} onAsk={p.onAsk} />
            : <Story result={result} project={project} onRestore={p.onRestore} />}
        </Drawer>
      )}
      {ordering && <OrderModal result={result} project={project} product={product} onClose={() => setOrdering(false)} />}
    </main>
  );
}
