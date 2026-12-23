import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { critique, critiqueChange, preferRevision, revisionNotes } from '../engine/designer';
import { generateDesign, type DesignResult } from '../engine/generate';
import { effectiveStock } from '../engine/inventory';
import type { DesignIntent } from '../engine/types';
import { aiDesign } from '../lib/ai';
import { forgetPictures } from '../lib/pictures';
import { hasGivenName, shortName } from '../lib/names';
import { refreshAi } from '../lib/useAi';
import { money } from '../lib/util';
import { currentProject, latestIntent, uid, undoTarget, useStore, type ChatMessage, type Pending } from './store';

/** What the designer is doing, in the person's words (labels in room/Making.tsx). */
export type Phase = 'design' | 'build' | 'fix' | 'finish';
export interface Work { projectId: string; request: string; phase: Phase; detail: string; started: number; change: boolean }

// The one request in progress, shared with pages outside the room (the Shelf). Never saved: a reload ends it.
let working: Work | null = null;
let request: AbortController | null = null;
const watchers = new Set<() => void>();
const setWork = (w: Work | null) => { working = w; watchers.forEach((f) => f()); };
const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };
export const useWork = () => useSyncExternalStore(watch, () => working);
/** Stop the designer. Nothing saved is touched. */
export const stopWork = () => request?.abort();
/** A request that ended without a design. `request` is kept so nothing has to be typed again. */
export interface Stuck { projectId: string; kind: 'failed' | 'question' | 'none' | 'stopped'; request: string; reason: string }

export const STOPPED = 'Stopped. Your build was not changed.';
export const NO_DESIGNER = 'No AI designer is connected, so I can’t design this yet.';

const msg = (role: ChatMessage['role'], text: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: uid('m'), role, text, at: Date.now(), ...extra });
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Lead with the model itself (one sentence, size, price); engine and repair history go in the details. */
function summarize(r: DesignResult): ChatMessage {
  const bullets: string[] = [];
  const target = r.intent.targetPieces ? ` (you asked for about ${r.intent.targetPieces})` : '';
  bullets.push(`${r.pieces} real pieces${target} · ${r.dims.w}×${r.dims.d} studs · ${r.steps.length} build steps`);
  if (r.intent.mode === 'market') bullets.push(`Complete kit estimate: ${money(r.quotes.kit.price)} · instructions only ${money(r.quotes.digital.price)}`);
  else bullets.push(`You own ${r.pieces - r.quotes.missing.pieces} of ${r.pieces} pieces · missing-parts order ${r.quotes.missing.pieces ? money(r.quotes.missing.price) : '$0'}`);
  if (r.validation.floatingCount) bullets.push(`⚠ ${r.validation.floatingCount} bricks are not connected.`);
  if (r.status === 'infeasible') bullets.push('⚠ Not every constraint could be met: details below.');
  const title = r.intent.script.title || r.intent.title;
  return msg('assistant', r.intent.script.summary ? `${title}: ${r.intent.script.summary}` : `Here’s ${title}.`, { bullets, details: r.messages, tone: r.status === 'infeasible' ? 'warn' : 'info' });
}

/**
 * The open project's built result, and everything that changes it: asking the designer (design, check, one automatic
 * revision), settings, and restoring a version. A design keeps running while other pages are open.
 */
export function useDesigner() {
  const { state, dispatch } = useStore();
  const project = currentProject(state);
  const intent = latestIntent(project);
  const [built, setBuilt] = useState<{ projectId: string; result: DesignResult } | null>(null);
  const work = useWork();
  const [stuck, setStuck] = useState<Stuck | null>(null);
  const [arrivals, setArrivals] = useState(0); // goes up when a new model should drop onto the bench
  const now = useRef({ state, project, intent });
  useEffect(() => { now.current = { state, project, intent }; });

  // rebuild whenever the design, inventory or pricing changes (skip if commit() just built this exact input)
  const lastGen = useRef<{ id: string; intent: DesignIntent; inv: unknown; pricing: unknown } | null>(null);
  const projectId = project?.id ?? null;
  useEffect(() => {
    if (!intent || !projectId) return;
    const g = lastGen.current;
    if (g && g.id === projectId && g.inv === state.inventory && g.pricing === state.pricing && JSON.stringify(g.intent) === JSON.stringify(intent)) return;
    let done = false;
    const t = setTimeout(() => {
      done = true;
      lastGen.current = { id: projectId, intent, inv: state.inventory, pricing: state.pricing };
      setBuilt({ projectId, result: generateDesign(intent, state.inventory, state.pricing) });
    }, 10);
    return () => { if (!done) clearTimeout(t); };
  }, [projectId, intent, state.inventory, state.pricing]);

  /** Save a version in a project and, if that project is open, show it. */
  const commit = useCallback((id: string, next: DesignIntent, summary: string, notes: string[], { isNew = false, versionId = uid('v'), back, ready }: { isNew?: boolean; versionId?: string; back?: string; ready?: DesignResult } = {}) => {
    const { inventory, pricing } = now.current.state;
    const r = ready ?? generateDesign(next, inventory, pricing);
    const versions = now.current.state.projects.find((p) => p.id === id)?.versions;
    const reply = summarize(r);
    if (notes.length) reply.details = [...notes, ...(reply.details ?? [])];
    dispatch({ type: 'addVersion', id, version: { id: versionId, at: Date.now(), intent: next, summary, price: r.quotes.kit.price, pieces: r.pieces, back: back ?? versions?.[versions.length - 1]?.id ?? '' }, chat: [reply] });
    // the design names a new project, unless the person already did
    const named = now.current.state.projects.find((p) => p.id === id);
    if (isNew && next.title && named && hasGivenName(named)) dispatch({ type: 'updateProject', id, patch: { name: next.title.slice(0, 48) } });
    if (now.current.state.currentId === id) { // finishing in the background leaves the open build alone
      lastGen.current = { id, intent: next, inv: inventory, pricing };
      setBuilt({ projectId: id, result: r });
    }
  }, [dispatch]);

  /** Change a setting on the open design. */
  const apply = useCallback((next: DesignIntent, label: string) => { const p = now.current.project; if (p && working?.projectId !== p.id) commit(p.id, next, label, [label]); }, [commit]);
  /** One change back. It is saved as a new version, so nothing is lost. */
  const undo = useCallback(() => {
    const p = now.current.project, to = undoTarget(p);
    if (!p || !to || working?.projectId === p.id) return;
    const i = p.versions.indexOf(to), further = to.back ?? p.versions[i - 1]?.id ?? '';
    commit(p.id, to.intent, `Undid: ${p.versions[p.versions.length - 1].summary}`.slice(0, 200), ['Went back one change.'], { back: further });
    setArrivals((n) => n + 1);
  }, [commit]);

  // a finished change waits for the person; its build is worked out once and kept while the page is open
  const pending = project?.pending ?? null;
  const [waiting, setWaiting] = useState<{ id: string; inv: unknown; pricing: unknown; result: DesignResult } | null>(null);
  const waitingFits = !!pending && waiting?.id === pending.id && waiting.inv === state.inventory && waiting.pricing === state.pricing;
  useEffect(() => {
    if (!pending || waitingFits) return;
    const t = setTimeout(() => setWaiting({ id: pending.id, inv: state.inventory, pricing: state.pricing, result: generateDesign(pending.intent, state.inventory, state.pricing) }), 10);
    return () => clearTimeout(t);
  }, [pending, waitingFits, state.inventory, state.pricing]);
  const keep = useCallback(() => {
    const p = now.current.project, c = p?.pending;
    if (!p || !c) return;
    dispatch({ type: 'updateProject', id: p.id, patch: { pending: undefined } });
    commit(p.id, c.intent, c.request, c.notes, { versionId: c.id, ready: waitingFits ? waiting!.result : undefined });
    setArrivals((n) => n + 1);
  }, [commit, dispatch, waiting, waitingFits]);
  /** Leave the build as it was. Returns the request, so the words can be changed and sent again. */
  const turnDown = useCallback(() => {
    const p = now.current.project, c = p?.pending;
    if (!p || !c) return '';
    forgetPictures([c.id]);
    dispatch({ type: 'updateProject', id: p.id, patch: { pending: undefined } });
    dispatch({ type: 'appendChat', id: p.id, messages: [msg('assistant', 'You went back. Your build was not changed.')] });
    return c.request;
  }, [dispatch]);
  const restore = useCallback((next: DesignIntent) => { apply(next, 'Restored an earlier version.'); setArrivals((n) => n + 1); }, [apply]);

  /**
   * Ask the designer. `fresh` starts a new project; `into` continues one that never got a design; `again` repeats a
   * request that is already in the conversation.
   */
  const send = useCallback(async (raw: string, { fresh = false, into, again = false }: { fresh?: boolean; into?: string; again?: boolean } = {}) => {
    const text = raw.trim();
    if (!text || request || (!fresh && !into && now.current.project?.pending)) return;
    const ctl = request = new AbortController();
    const { state: s, project: open } = now.current;
    const reuse = into ? s.projects.find((p) => p.id === into && !p.versions.length) : undefined;
    const base = reuse ?? (fresh ? null : open);
    const current = latestIntent(base);
    // the person's message is saved and shown straight away, in the project it belongs to
    let id: string;
    if (base) {
      id = base.id;
      if (reuse) dispatch({ type: 'open', id });
      if (!again) dispatch({ type: 'appendChat', id, messages: [msg('user', text)] });
    } else {
      id = uid('p');
      dispatch({ type: 'newProject', project: { id, name: shortName(text), autoName: shortName(text), created: Date.now(), updated: Date.now(), versions: [], chat: [msg('user', text)] } });
    }
    const started = Date.now();
    const at = (phase: Phase, detail = '') => setWork({ projectId: id, request: text, phase, detail, started, change: !!current });
    const say = (m: ChatMessage) => dispatch({ type: 'appendChat', id, messages: [m] });
    const stop = (kind: Stuck['kind'], reason: string) => setStuck({ projectId: id, kind, request: text, reason });
    setStuck(null); at('design');
    try {
      const { model: use } = await refreshAi(ctl.signal);
      ctl.signal.throwIfAborted();
      if (!use) {
        say(msg('assistant', `${NO_DESIGNER} Connect ChatGPT (Codex), OpenAI, Claude or a local model: see “Connect an AI designer” in the README, then restart the app.`, { tone: 'warn' }));
        stop('none', ''); return;
      }
      const stock = effectiveStock(s.inventory);
      const have = stock.size ? stock : null;
      const build = (i: DesignIntent) => generateDesign(i, now.current.state.inventory, now.current.state.pricing);
      // round 1: the designer writes a script; the engine builds and checks it
      const first = await aiDesign(text, current, have, undefined, use.id, ctl.signal);
      if (!first.intent) { say(msg('assistant', first.reply, { tone: 'warn' })); stop('question', first.reply); return; }
      at('build');
      await pause(30); // let the screen repaint before the engine runs
      let chosen = first.intent;
      const one = build(chosen);
      const before = current ? build(current) : null; // a change is judged on what it changed
      const check = (r: DesignResult) => (before ? critiqueChange(r, before) : critique(r));
      let problems = check(one);
      const notes = [`Designed by ${first.model || use.label}.`];
      // rounds 2 and 3: send the engine's findings back, keep whichever result checks out better, stop when nothing is
      // left to improve or a revision did not help
      for (let round = 0, best = one; round < 2 && problems.length; round++) {
        at('fix', `The check found ${problems.length} thing${problems.length === 1 ? '' : 's'} to improve; the designer is reworking ${problems.length === 1 ? 'it' : 'them'}.`);
        try {
          const second = await aiDesign(text, current, have, revisionNotes(best, problems), use.id, ctl.signal);
          if (!second.intent) break;
          const two = build(second.intent);
          if (!preferRevision(best, two)) { notes.push('A revision was tried but checked out worse, so the version before it is shown.'); break; }
          notes.push(`Revised after the engine found: ${problems.join(' ')}`); chosen = second.intent; best = two; problems = check(two);
        } catch (e) { if (ctl.signal.aborted) throw e; notes.push(`Revision failed (${e instanceof Error ? e.message : 'error'}); showing the version before it.`); break; }
      }
      if (problems.length) notes.push(`Still open: ${problems.join(' ')}`);
      at('finish');
      await pause(30);
      ctl.signal.throwIfAborted();
      if (current) { // a change is only kept once the person has seen it
        const { inventory, pricing } = now.current.state;
        const change: Pending = { id: uid('v'), at: Date.now(), intent: chosen, request: text, notes };
        const r = build(chosen);
        dispatch({ type: 'updateProject', id, patch: { pending: change } });
        say(msg('assistant', 'Your change is ready. Compare it with your build, then keep it or go back.'));
        if (now.current.state.currentId === id) setWaiting({ id: change.id, inv: inventory, pricing, result: r });
        return;
      }
      commit(id, chosen, text, notes, { isNew: true });
      setArrivals((n) => n + 1);
    } catch (e) {
      if (ctl.signal.aborted) { // the person's own choice, so no error: a change goes back to the build, a new idea can be tried again
        if (current) say(msg('assistant', STOPPED)); else stop('stopped', '');
        return;
      }
      const why = e instanceof Error ? e.message : 'unknown error';
      say(msg('assistant', `The AI designer failed: ${why}`, { tone: 'error' }));
      stop('failed', why);
    } finally { request = null; setWork(null); }
  }, [dispatch, commit]);

  // a change the page was closed on: the build is there, and the words can be sent again
  const last = project?.chat[project.chat.length - 1];
  const cut = !!project?.versions.length && last?.role === 'user' && work?.projectId !== project.id;
  // a project that never got a design (a failure, a question, or the page closed mid-way) opens where it stopped
  let halted: Stuck | null = project && stuck?.projectId === project.id ? stuck : null;
  if (project && cut && last && !halted) halted = { projectId: project.id, kind: 'stopped', request: last.text, reason: '' };
  if (project && !project.versions.length && !halted) {
    const request = [...project.chat].reverse().find((m) => m.role === 'user')?.text ?? project.name;
    const kind = last?.role !== 'assistant' || last.text.startsWith(NO_DESIGNER) ? 'stopped' : last.tone === 'error' ? 'failed' : 'question';
    halted = { projectId: project.id, kind, request, reason: last?.role === 'assistant' ? last.text.replace(/^The AI designer failed: /, '') : '' };
  }

  return {
    project, intent,
    result: project && built?.projectId === project.id && intent ? built.result : null,
    work, stuck: work && work.projectId === project?.id ? null : halted, arrivals,
    pending, after: waitingFits ? waiting!.result : null, keep, turnDown, undo, canUndo: !!undoTarget(project),
    send, apply, restore, dismiss: () => { if (project && cut) dispatch({ type: 'appendChat', id: project.id, messages: [msg('assistant', STOPPED)] }); setStuck(null); setArrivals((n) => n + 1); },
  };
}
export type Designer = ReturnType<typeof useDesigner>;
