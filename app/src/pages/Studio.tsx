import { useCallback, useEffect, useRef, useState } from 'react';
import Viewer3D from '../components/Viewer3D';
import { CustomizePanel, InstructionsPanel, OverviewPanel, PartsPanel } from '../components/StudioPanels';
import CheckoutModal from '../components/CheckoutModal';
import { currentProject, latestIntent, uid, useStore, type ChatMessage } from '../state/store';
import { aiDesign, aiLabel, fetchAiStatus, type AiStatus } from '../lib/ai';
import { generateDesign, type DesignResult } from '../engine/generate';
import { critique, preferRevision } from '../engine/designer';
import type { DesignIntent } from '../engine/types';
import { colorName, partName } from '../engine/catalog';
import { effectiveStock } from '../engine/inventory';
import { colorHex } from '../engine/pricing';
import { EXAMPLES, PENDING_PROMPT_KEY, cmH, money } from '../lib/util';
import { go } from '../App';

type Tab = 'overview' | 'parts' | 'instructions' | 'customize';

const SUGGESTIONS = ['Make it taller', 'Change the roof to red', 'Add more detail', 'Make it cheaper', 'Use only the bricks I own', 'Add a garden with a fence'];

const msg = (role: ChatMessage['role'], text: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: uid('m'), role, text, at: Date.now(), ...extra });

/** Lead with the model itself (one sentence, size, price); engine and repair history go in an expandable section. */
function summarize(r: DesignResult): ChatMessage {
  const bullets: string[] = [];
  const target = r.intent.targetPieces ? ` (you asked for about ${r.intent.targetPieces})` : '';
  bullets.push(`${r.pieces} real pieces${target} · ${r.dims.w}×${r.dims.d} studs · ${r.steps.length} build steps`);
  if (r.intent.mode === 'market') bullets.push(`Complete kit estimate: ${money(r.quotes.kit.price)} · instructions only ${money(r.quotes.digital.price)}`);
  else bullets.push(`You own ${r.pieces - r.quotes.missing.pieces} of ${r.pieces} pieces · missing-parts order ${r.quotes.missing.pieces ? money(r.quotes.missing.price) : '$0'}`);
  const v = r.validation;
  if (v.floatingCount) bullets.push(`⚠ ${v.floatingCount} bricks are not connected — see Overview.`);
  if (r.status === 'infeasible') bullets.push('⚠ Not every constraint could be met: details below.');
  const tone = r.status === 'infeasible' ? 'warn' : 'info';
  const title = r.intent.script.title || r.intent.title;
  const head = r.intent.script.summary ? `${title}: ${r.intent.script.summary}` : `Here’s ${title}.`;
  return msg('assistant', head, { bullets, details: r.messages, tone });
}

export default function Studio() {
  const { state, dispatch } = useStore();
  const project = currentProject(state);
  const intent = latestIntent(project);
  const currentProj = project, curIntent = intent;
  const [result, setResult] = useState<DesignResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [text, setText] = useState('');
  const [step, setStep] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [missingOnly, setMissingOnly] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const chatEnd = useRef<HTMLDivElement>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [aiChecked, setAiChecked] = useState(false);
  useEffect(() => { fetchAiStatus().then((s) => { setAi(s); setAiChecked(true); }); }, []);
  const [progress, setProgress] = useState('');

  // regenerate whenever the design, inventory or pricing changes (skip if commit() just generated this exact input)
  const lastGen = useRef<{ intent: DesignIntent; inv: unknown; pricing: unknown } | null>(null);
  useEffect(() => {
    if (!intent) { setResult(null); return; }
    const g = lastGen.current;
    if (g && g.inv === state.inventory && g.pricing === state.pricing && JSON.stringify(g.intent) === JSON.stringify(intent)) return;
    lastGen.current = { intent, inv: state.inventory, pricing: state.pricing };
    setBusy(true);
    let done = false;
    const t = setTimeout(() => {
      try { setResult(generateDesign(intent, state.inventory, state.pricing)); }
      finally { done = true; setBusy(false); }
    }, 10);
    // if cancelled before running, forget the memo so the next run (e.g. StrictMode re-run) still generates
    return () => { if (!done) { clearTimeout(t); setBusy(false); lastGen.current = null; } };
  }, [intent, state.inventory, state.pricing]);

  useEffect(() => { setStep(null); setSelected(null); }, [project?.id, project?.versions.length]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [project?.chat.length]);

  const commit = useCallback((next: DesignIntent, userText: string | null, notes: string[], isNew: boolean) => {
    const r = generateDesign(next, state.inventory, state.pricing);
    lastGen.current = { intent: next, inv: state.inventory, pricing: state.pricing };
    const reply = summarize(r);
    if (notes.length) reply.details = [...notes, ...(reply.details ?? [])];
    const chat = [...(userText ? [msg('user', userText)] : []), reply];
    const version = { id: uid('v'), at: Date.now(), intent: next, summary: userText ?? 'Edited with controls', price: r.quotes.kit.price, pieces: r.pieces };
    if (isNew || !project) {
      const name = (next.title || userText || 'Untitled design').slice(0, 48);
      dispatch({ type: 'newProject', project: { id: uid('p'), name: name[0].toUpperCase() + name.slice(1), created: Date.now(), updated: Date.now(), versions: [version], chat } });
    } else {
      dispatch({ type: 'addVersion', id: project.id, version, chat });
    }
    setResult(r);
  }, [state.inventory, state.pricing, project, dispatch]);

  const send = useCallback(async (raw: string, forceNew = false) => {
    const t = raw.trim();
    if (!t) return;
    setText('');
    const project = forceNew ? null : currentProj;
    const intent = forceNew ? null : curIntent;
    const say = (m: ChatMessage[], name = 'New design') => {
      if (project) dispatch({ type: 'appendChat', id: project.id, messages: m });
      else dispatch({ type: 'newProject', project: { id: uid('p'), name, created: Date.now(), updated: Date.now(), versions: [], chat: m } });
    };
    if (!ai) {
      say([msg('user', t), msg('assistant', 'No AI designer is connected, so I can’t design this yet. Connect ChatGPT (Codex), OpenAI, Claude or a local model: see “Connect an AI designer” in the README, then restart the app.', { tone: 'warn' })]);
      return;
    }
    setBusy(true);
    const stock = effectiveStock(state.inventory);
    try {
      // round 1: the designer writes a script; the engine builds and checks it
      setProgress(`Designing with ${aiLabel(ai)}…`);
      const first = await aiDesign(t, intent, stock.size ? stock : null);
      if (!first.intent) { say([msg('user', t), msg('assistant', first.reply, { tone: 'warn' })]); return; }
      let chosen = first.intent;
      let built = generateDesign(chosen, state.inventory, state.pricing);
      let problems = critique(built);
      const notes = [`Designed by ${aiLabel(ai)}.`];
      // round 2: send the engine's findings back for one revision, keep whichever result checks out better
      if (problems.length) {
        setProgress(`Checking found ${problems.length} issue(s); asking ${aiLabel(ai)} to fix them…`);
        try {
          const second = await aiDesign(t, intent, stock.size ? stock : null, `Your script:\n${JSON.stringify(chosen.script.ops)}\n\nProblems:\n- ${problems.join('\n- ')}`);
          if (second.intent) {
            const b2 = generateDesign(second.intent, state.inventory, state.pricing);
            const p2 = critique(b2);
            if (preferRevision(built, b2)) { notes.push(`Revised once after the engine found: ${problems.join(' ')}`); chosen = second.intent; built = b2; problems = p2; }
            else notes.push('A revision was tried but checked out worse, so the first version is shown.');
          }
        } catch (e) { notes.push(`Revision failed (${e instanceof Error ? e.message : 'error'}); showing the first version.`); }
        if (problems.length) notes.push(`Still open: ${problems.join(' ')}`);
      }
      commit(chosen, t, notes, !intent);
    } catch (e) {
      say([msg('user', t), msg('assistant', `The AI designer failed: ${e instanceof Error ? e.message : 'unknown error'}`, { tone: 'error' })]);
    } finally { setBusy(false); setProgress(''); }
  }, [curIntent, currentProj, state.inventory, state.pricing, dispatch, commit, ai]);

  const sendNew = (p: string) => { dispatch({ type: 'open', id: null }); void send(p, true); };
  // prompt handed over from the landing page
  useEffect(() => {
    if (!aiChecked) return; // wait until we know whether an AI designer is connected
    const p = sessionStorage.getItem(PENDING_PROMPT_KEY);
    if (p) { sessionStorage.removeItem(PENDING_PROMPT_KEY); dispatch({ type: 'open', id: null }); setTimeout(() => sendNew(p), 0); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiChecked]);

  const sel = result?.placements.find((p) => p.uid === selected);
  const totalSteps = result?.steps.length ?? 0;

  return (
    <div className="studio">
      {/* ---------------- chat ---------------- */}
      <section className="pane pane-left" aria-label="Design conversation">
        <div className="pane-head">
          <h2 className="grow" title={project?.name}>{project ? project.name : 'New design'}</h2>
          <button className="btn btn-sm" onClick={() => { dispatch({ type: 'open', id: null }); setResult(null); }}>New</button>
        </div>
        <div className="chat" aria-live="polite">
          {!project?.chat.length && (
            <div className="msg assistant">
              Describe anything you’d like to build: a style, details, colours, a piece count or a budget. For example:
              <div className="suggestions" style={{ marginTop: 8 }}>
                {EXAMPLES.slice(0, 6).map((e) => <button key={e} className="chip" onClick={() => send(e)}>{e}</button>)}
              </div>
            </div>
          )}
          {project?.chat.map((m) => (
            <div key={m.id} className={`msg ${m.role} ${m.tone ?? ''}`}>
              {m.text}
              {m.bullets?.length ? <ul>{m.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
              {m.details?.length ? <details className="msg-details"><summary>How it was built and checked ({m.details.length})</summary><ul>{m.details.map((b, i) => <li key={i}>{b}</li>)}</ul></details> : null}
            </div>
          ))}
          <div ref={chatEnd} />
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          {intent && <div className="suggestions">{SUGGESTIONS.map((s) => <button type="button" key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>}
          <label htmlFor="composer" className="sr-only">Message</label>
          <textarea id="composer" className="input" value={text} placeholder={intent ? 'Ask for a change… e.g. “add a second chimney”' : 'Describe your build: style, size, colours, piece count, budget…'}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <div className="row">
            <span className="interp-note grow">
              {ai ? <span title={ai.billed ? 'Each request is a billed API call on your account.' : ai.provider === 'codex' ? 'Uses your ChatGPT plan’s Codex allowance.' : 'Runs on your own machine; free.'}>
                Designer: {aiLabel(ai)}{ai.billed ? ' · billed per request' : ai.provider === 'codex' ? ' · uses your ChatGPT plan' : ' · local, free'}</span>
                : 'No AI designer connected: see the README to connect one.'}
            </span>
            <button className="btn btn-primary" type="submit" disabled={!text.trim() || busy}>Send</button>
          </div>
        </form>
      </section>

      {/* ---------------- 3D stage ---------------- */}
      <section className="pane stage" aria-label="3D model">
        {result && result.placements.length > 0 && (
          <Viewer3D placements={result.placements} step={step} selected={selected} onSelect={setSelected} resetSignal={resetSignal} />
        )}
        {!result && !busy && (
          <div className="empty-stage">
            <div>
              <h3 style={{ marginBottom: 8 }}>Your model will appear here</h3>
              <p className="muted small">Type a request on the left, or pick an example.</p>
            </div>
          </div>
        )}
        {busy && <div className="busy">{progress || 'Generating bricks…'}</div>}
        {result && (
          <div className="stage-toolbar">
            <div className="stage-stats grow">
              <span className="stat-pill"><b>{result.pieces}</b> pieces</span>
              <span className="stat-pill"><b>{result.bom.length}</b> part/colour lots</span>
              <span className="stat-pill">{result.dims.w}×{result.dims.d} studs · {cmH(result.dims.hUnits)} cm tall</span>
              {result.intent.mode !== 'market' && <span className="stat-pill"><b>{result.quotes.missing.pieces}</b> missing</span>}
              <span className="stat-pill">{result.intent.mode === 'market' ? <>Kit <b>{money(result.quotes.kit.price)}</b></> : <>Missing parts <b>{result.quotes.missing.pieces ? money(result.quotes.missing.price) : '$0'}</b></>}</span>
            </div>
            <button className="btn btn-sm" onClick={() => setResetSignal((n) => n + 1)} title="Reset camera">Reset view</button>
            {result.intent.maxPieces && result.pieces > result.intent.maxPieces
              ? <button className="btn btn-sm btn-accent" disabled={busy} title={`Over your ${result.intent.maxPieces}-piece limit, so it can't be ordered as a kit yet`} onClick={() => send(`Trim this to ${result.intent.maxPieces} pieces or fewer: remove hidden filler and repeated area first and keep every must-see feature.`)}>Trim to {result.intent.maxPieces} pieces</button>
              : <button className="btn btn-sm btn-accent" onClick={() => setCheckout(true)}>Order…</button>}
          </div>
        )}
        {result && (
          <div className="stage-bottom">
            {sel && (
              <div className="brick-info" role="status">
                <div className="row"><span className="swatch" style={{ background: colorHex(sel.color) }} /><b>{partName(sel.part)}</b><span className="mono muted">#{sel.part}</span></div>
                <div className="small muted">{colorName(sel.color)} · layer {sel.y + 1} · step {sel.step} · {sel.source === 'owned' ? 'from your bricks' : 'to purchase'}{sel.substitutedFrom !== undefined ? ` · substituted for ${colorName(sel.substitutedFrom)}` : ''}</div>
                <div className="small muted">Feature: {sel.feature.replace(/^\w+\d:/, '')}</div>
              </div>
            )}
            <span className="grow" />
            <div className="stepper" aria-label="Assembly steps">
              {step == null ? (
                <button className="btn btn-sm" onClick={() => { setStep(1); setTab('instructions'); }}>▶ Build step by step</button>
              ) : (
                <>
                  <button className="btn btn-sm" onClick={() => setStep(Math.max(1, step - 1))} disabled={step <= 1} aria-label="Previous step">‹</button>
                  <span className="small" style={{ minWidth: 92, textAlign: 'center' }}>Step <b>{step}</b> / {totalSteps}</span>
                  <button className="btn btn-sm" onClick={() => setStep(Math.min(totalSteps, step + 1))} disabled={step >= totalSteps} aria-label="Next step">›</button>
                  <button className="btn btn-sm btn-ghost" onClick={() => setStep(null)}>Show all</button>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ---------------- side panel ---------------- */}
      <section className="pane pane-right" aria-label="Design details">
        <div className="tabs" role="tablist">
          {(['overview', 'parts', 'instructions', 'customize'] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => { setTab(t); if (t === 'instructions' && step == null) setStep(1); }}>
              {t === 'overview' ? 'Overview' : t === 'parts' ? 'Parts & price' : t === 'instructions' ? 'Instructions' : 'Customize'}
            </button>
          ))}
        </div>
        <div className="tab-body">
          {!result || !intent ? (
            <div className="muted small">No design yet. Your price, parts list, instructions and controls will appear here.
              <div style={{ marginTop: 12 }}><button className="btn btn-sm" onClick={() => go('inventory')}>Set up my bricks first</button></div></div>
          ) : tab === 'overview' ? (
            <OverviewPanel result={result} project={project!} onApply={(i, label) => commit(i, null, [`Applied: ${label}`], false)} onRestore={(i) => commit(i, null, ['Restored an earlier version.'], false)} onMode={(m) => commit({ ...intent, mode: m }, null, [`Mode changed to ${m === 'market' ? 'complete kit' : m === 'owned' ? 'only my bricks' : 'my bricks + missing pieces'}.`], false)} />
          ) : tab === 'parts' ? (
            <PartsPanel result={result} missingOnly={missingOnly} setMissingOnly={setMissingOnly} projectName={project?.name ?? 'design'} />
          ) : tab === 'instructions' ? (
            <InstructionsPanel result={result} step={step ?? 1} setStep={setStep} projectName={project?.name ?? 'design'} />
          ) : (
            <CustomizePanel intent={intent} onChange={(i, label) => commit(i, null, [label], false)} />
          )}
        </div>
      </section>
      {checkout && result && project && <CheckoutModal result={result} project={project} onClose={() => setCheckout(false)} />}
    </div>
  );
}
