import { useCallback, useEffect, useRef, useState } from 'react';
import Viewer3D from '../components/Viewer3D';
import { CustomizePanel, InstructionsPanel, OverviewPanel, PartsPanel } from '../components/StudioPanels';
import CheckoutModal from '../components/CheckoutModal';
import { currentProject, latestIntent, uid, useStore, type ChatMessage } from '../state/store';
import { interpret, type ParseOutcome } from '../engine/parser';
import { aiInterpret, aiLabel, fetchAiStatus, type AiStatus } from '../lib/ai';
import { autoOwned, generateDesign, type DesignResult } from '../engine/generate';
import type { DesignIntent } from '../engine/types';
import { colorName, partName } from '../engine/catalog';
import { effectiveStock, totalPieces } from '../engine/inventory';
import { colorHex } from '../engine/pricing';
import { EXAMPLES, PENDING_PROMPT_KEY, cmH, money } from '../lib/util';
import { go } from '../App';

type Tab = 'overview' | 'parts' | 'instructions' | 'customize';

const SUGGESTIONS = ['Make it taller', 'Change the roof to red', 'Make it cheaper', 'Use only the bricks I own', 'Show me which pieces I am missing', 'Add a small tree on the right'];

const msg = (role: ChatMessage['role'], text: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: uid('m'), role, text, at: Date.now(), ...extra });

function summarize(r: DesignResult): ChatMessage {
  const bullets: string[] = [];
  bullets.push(`${r.placements.length} pieces · ${r.dims.w}×${r.dims.d} studs · ${r.steps.length} steps`);
  if (r.intent.mode === 'market') bullets.push(`Complete kit estimate: ${money(r.quotes.kit.price)}`);
  else bullets.push(`You own ${r.placements.length - r.quotes.missing.pieces} of ${r.placements.length} pieces · missing-parts order ${r.quotes.missing.pieces ? money(r.quotes.missing.price) : '$0'}`);
  bullets.push(...r.messages);
  const v = r.validation;
  if (v.floatingCount) bullets.push(`⚠ ${v.floatingCount} bricks are not connected — see Overview.`);
  const tone = r.status === 'infeasible' ? 'warn' : 'info';
  const head = r.status === 'infeasible' ? 'I could not meet every constraint — here is the closest honest result:' : r.status === 'adjusted' ? 'Done — with some adjustments:' : 'Here’s your design:';
  return msg('assistant', head, { bullets, tone });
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
  const [useAi, setUseAi] = useState(() => localStorage.getItem('kitwright:useAi') !== '0');
  const [aiChecked, setAiChecked] = useState(false);
  useEffect(() => { fetchAiStatus().then((s) => { setAi(s); setAiChecked(true); }); }, []);
  const aiOn = !!ai && useAi;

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
    if (notes.length) reply.bullets = [...notes, ...(reply.bullets ?? [])];
    const chat = [...(userText ? [msg('user', userText)] : []), reply];
    const version = { id: uid('v'), at: Date.now(), intent: next, summary: userText ?? 'Edited with controls', price: r.quotes.kit.price, pieces: r.placements.length };
    if (isNew || !project) {
      const name = (userText ?? 'Untitled design').replace(/^(please\s+)?(build|create|design|make)( me)?\s+(a|an)?\s*/i, '').slice(0, 48) || 'Untitled design';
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
    setBusy(true);
    const project = forceNew ? null : currentProj;
    const intent = forceNew ? null : curIntent;
    const ctx = { lastPrice: result && !forceNew ? (result.intent.mode === 'market' ? result.quotes.kit.price : result.quotes.missing.price) : undefined };
    let out: ParseOutcome;
    let via = 'Rule-based parser';
    if (aiOn && ai) {
      try { const r = await aiInterpret(t, intent); out = r; via = `Interpreted by ${aiLabel(ai)}`; }
      catch (e) { out = interpret(t, intent, ctx); via = `AI interpreter failed (${e instanceof Error ? e.message : 'error'}); used the rule-based parser instead`; }
    } else {
      await new Promise((r) => setTimeout(r, 10));
      out = interpret(t, intent, ctx);
    }
    if (aiOn) { out = { ...out, changes: [`${via}.`, ...out.changes] }; if (out.clarification) out.clarification = `${out.clarification} (${via}.)`; }
    {
      try {
        if (out.action === 'autoOwned') {
          const stock = effectiveStock(state.inventory);
          if (!totalPieces(stock)) {
            const m = [msg('user', t), msg('assistant', 'Your inventory is empty. Add a set or pieces on “My bricks” (sample collections are available), then ask again.', { tone: 'warn' })];
            if (project) dispatch({ type: 'appendChat', id: project.id, messages: m });
            else dispatch({ type: 'newProject', project: { id: uid('p'), name: 'From my bricks', created: Date.now(), updated: Date.now(), versions: [], chat: m } });
            return;
          }
          const found = autoOwned(state.inventory, state.pricing, 3);
          if (!found.length) {
            const m = [msg('user', t), msg('assistant', 'I could not find any supported design that your current inventory can fully build, even at the smallest size. Try adding more pieces or allow buying a few missing parts.', { tone: 'warn' })];
            if (project) dispatch({ type: 'appendChat', id: project.id, messages: m }); else dispatch({ type: 'newProject', project: { id: uid('p'), name: 'From my bricks', created: Date.now(), updated: Date.now(), versions: [], chat: m } });
            return;
          }
          const best = found[0];
          const others = found.slice(1).map((f) => `${f.intent.subjects[0].label} (${f.placements.length} pieces)`);
          commit(best.intent, t, [`Searched every supported design for one your bricks can fully build. Best fit: ${best.intent.subjects[0].label.toLowerCase()} at ${Math.round(best.intent.subjects[0].scale * 100)}% scale.`, ...(others.length ? [`Other options that fit: ${others.join(', ')}.`] : [])], true);
          return;
        }
        if (out.clarification || !out.intent) {
          const m = [msg('user', t), msg('assistant', out.clarification ?? 'Could you rephrase that?', { tone: 'warn' })];
          if (project) dispatch({ type: 'appendChat', id: project.id, messages: m });
          else dispatch({ type: 'newProject', project: { id: uid('p'), name: 'New design', created: Date.now(), updated: Date.now(), versions: [], chat: m } });
          return;
        }
        commit(out.intent, t, out.changes, out.isNew);
        if (out.action === 'showMissing') { setTab('parts'); setMissingOnly(true); }
        if (out.action === 'showParts') { setTab('parts'); setMissingOnly(false); }
        if (out.action === 'showInstructions') { setTab('instructions'); setStep(1); }
      } finally { setBusy(false); }
    }
  }, [curIntent, currentProj, result, state.inventory, state.pricing, dispatch, commit, aiOn, ai]);

  const sendNew = (p: string) => {
    if (aiOn) { dispatch({ type: 'open', id: null }); void send(p, true); return; }
    const out = interpret(p, null);
    if (out.intent && !out.clarification) commit(out.intent, p, out.changes, true);
    else if (out.action === 'autoOwned') { dispatch({ type: 'open', id: null }); void send(p, true); }
    else dispatch({ type: 'newProject', project: { id: uid('p'), name: 'New design', created: Date.now(), updated: Date.now(), versions: [], chat: [msg('user', p), msg('assistant', out.clarification ?? 'Could you rephrase that?', { tone: 'warn' })] } });
  };
  // prompt handed over from the landing page
  useEffect(() => {
    if (!aiChecked) return; // wait until we know whether an AI interpreter is connected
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
              Describe what you’d like to build — a subject, colours, size and budget. For example:
              <div className="suggestions" style={{ marginTop: 8 }}>
                {EXAMPLES.slice(0, 6).map((e) => <button key={e} className="chip" onClick={() => send(e)}>{e}</button>)}
              </div>
            </div>
          )}
          {project?.chat.map((m) => (
            <div key={m.id} className={`msg ${m.role} ${m.tone ?? ''}`}>
              {m.text}
              {m.bullets?.length ? <ul>{m.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
            </div>
          ))}
          <div ref={chatEnd} />
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          {intent && <div className="suggestions">{SUGGESTIONS.map((s) => <button type="button" key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>}
          <label htmlFor="composer" className="sr-only">Message</label>
          <textarea id="composer" className="input" value={text} placeholder={intent ? 'Ask for a change… e.g. “make the towers taller”' : 'Describe your build…'}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <div className="row">
            <span className="interp-note grow">
              {ai ? (
                <label title={ai.billed ? 'Each request is a billed Claude API call on your account.' : 'Runs on your own machine; free.'}>
                  <input type="checkbox" checked={useAi} onChange={(e) => { setUseAi(e.target.checked); localStorage.setItem('kitwright:useAi', e.target.checked ? '1' : '0'); }} />{' '}
                  Interpreter: {useAi ? <>{aiLabel(ai)}{ai.billed ? ' · billed per request' : ' · local, free'}</> : 'local rule-based parser (AI available but switched off)'}
                </label>
              ) : 'Interpreter: local rule-based parser — no AI model connected.'}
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
        {busy && <div className="busy">Generating bricks…</div>}
        {result && (
          <div className="stage-toolbar">
            <div className="stage-stats grow">
              <span className="stat-pill"><b>{result.placements.length}</b> pieces</span>
              <span className="stat-pill"><b>{result.bom.length}</b> part/colour lots</span>
              <span className="stat-pill">{result.dims.w}×{result.dims.d} studs · {cmH(result.dims.hUnits)} cm tall</span>
              {result.intent.mode !== 'market' && <span className="stat-pill"><b>{result.quotes.missing.pieces}</b> missing</span>}
              <span className="stat-pill">{result.intent.mode === 'market' ? <>Kit <b>{money(result.quotes.kit.price)}</b></> : <>Missing parts <b>{result.quotes.missing.pieces ? money(result.quotes.missing.price) : '$0'}</b></>}</span>
            </div>
            <button className="btn btn-sm" onClick={() => setResetSignal((n) => n + 1)} title="Reset camera">Reset view</button>
            <button className="btn btn-sm btn-accent" onClick={() => setCheckout(true)}>Order…</button>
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
