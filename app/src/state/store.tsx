import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { DesignIntent, Inventory } from '../engine/types';
import { emptyInventory } from '../engine/inventory';
import { DEFAULT_PRICING, SUPPLIERS, type PricingConfig } from '../engine/pricing';

export interface ChatMessage { id: string; role: 'user' | 'assistant'; text: string; bullets?: string[]; details?: string[]; tone?: 'info' | 'warn' | 'error'; at: number }
export interface Version { id: string; at: number; intent: DesignIntent; summary: string; price?: number; pieces?: number; back?: string /* the version Undo returns to; '' = none */ }
/** A finished change the person has not kept yet. */
export interface Pending { id: string; at: number; intent: DesignIntent; request: string; notes: string[] }
export interface Project { id: string; name: string; autoName?: string /* the name Kitmi gave it, until the design names it */; created: number; updated: number; versions: Version[]; chat: ChatMessage[]; pending?: Pending }
export interface SimOrder { id: string; at: number; projectId: string; product: string; total: number; pieces: number }

export interface AppState {
  inventory: Inventory;
  projects: Project[];
  currentId: string | null;
  pricing: PricingConfig;
  orders: SimOrder[];
}

type Action =
  | { type: 'setInventory'; inventory: Inventory }
  | { type: 'newProject'; project: Project }
  | { type: 'updateProject'; id: string; patch: Partial<Project> }
  | { type: 'addVersion'; id: string; version: Version; chat?: ChatMessage[] }
  | { type: 'appendChat'; id: string; messages: ChatMessage[] }
  | { type: 'open'; id: string | null }
  | { type: 'deleteProject'; id: string }
  | { type: 'setPricing'; pricing: PricingConfig }
  | { type: 'addOrder'; order: SimOrder }
  | { type: 'reset' };

const KEY = 'kitmi:v2';

const initial = (): AppState => ({ inventory: emptyInventory(), projects: [], currentId: null, pricing: DEFAULT_PRICING, orders: [] });

/** Prices saved while Kitmi still planned a stock of its own move to today's defaults for the things that changed. */
function loadPricing(p: Partial<PricingConfig> | undefined): PricingConfig {
  const all = { ...DEFAULT_PRICING, ...(p ?? {}) };
  if (all.instructionsPrint === 1.5) all.instructionsPrint = DEFAULT_PRICING.instructionsPrint; // the old default: a printed booklet in the box
  return all.supplier in SUPPLIERS ? all : { ...all, supplier: DEFAULT_PRICING.supplier };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial();
    const s = JSON.parse(raw) as Partial<AppState>;
    const base = initial();
    const inv = s.inventory && Array.isArray(s.inventory.sets) && Array.isArray(s.inventory.loose) && Array.isArray(s.inventory.adjustments) ? s.inventory : base.inventory;
    const projects = Array.isArray(s.projects) ? s.projects.filter((p) => p && typeof p.id === 'string' && Array.isArray(p.versions) && Array.isArray(p.chat)).map((p) => (p.pending && !(p.versions.length && Array.isArray(p.pending.intent?.script?.ops) && Array.isArray(p.pending.notes)) ? { ...p, pending: undefined } : p)) : [];
    return {
      ...base, inventory: inv, projects,
      currentId: projects.some((p) => p.id === s.currentId) ? s.currentId! : null,
      orders: Array.isArray(s.orders) ? s.orders : [],
      pricing: loadPricing(s.pricing),
    };
  } catch { return initial(); }
}

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'setInventory': return { ...s, inventory: a.inventory };
    case 'newProject': return { ...s, projects: [a.project, ...s.projects], currentId: a.project.id };
    case 'updateProject': return { ...s, projects: s.projects.map((p) => (p.id === a.id ? { ...p, ...a.patch, updated: Date.now() } : p)) };
    case 'addVersion': return { ...s, projects: s.projects.map((p) => (p.id === a.id ? { ...p, versions: [...p.versions, a.version].slice(-40), chat: a.chat ? [...p.chat, ...a.chat] : p.chat, updated: Date.now() } : p)) };
    case 'appendChat': return { ...s, projects: s.projects.map((p) => (p.id === a.id ? { ...p, chat: [...p.chat, ...a.messages].slice(-200), updated: Date.now() } : p)) };
    case 'open': return { ...s, currentId: a.id };
    case 'deleteProject': return { ...s, projects: s.projects.filter((p) => p.id !== a.id), currentId: s.currentId === a.id ? null : s.currentId };
    case 'setPricing': return { ...s, pricing: a.pricing };
    case 'addOrder': return { ...s, orders: [a.order, ...s.orders] };
    case 'reset': return initial();
  }
}

const Ctx = createContext<{ state: AppState; dispatch: (a: Action) => void } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const unsaved = useRef<(() => void) | null>(null);
  useEffect(() => {
    const save = unsaved.current = () => { unsaved.current = null; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota: ignore */ } };
    const t = setTimeout(save, 150);
    return () => clearTimeout(t);
  }, [state]);
  useEffect(() => { // closing or reloading within those 150 ms must not lose anything
    const flush = () => unsaved.current?.();
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider missing');
  return v;
}

export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function currentProject(s: AppState) { return s.projects.find((p) => p.id === s.currentId) ?? null; }
/** The version "Undo last change" goes back to. Undoing twice goes back two changes instead of forth again. */
export function undoTarget(p: Project | null): Version | null {
  const last = p?.versions[p.versions.length - 1];
  if (!p || !last || last.back === '') return null;
  return (last.back ? p.versions.find((v) => v.id === last.back) : p.versions[p.versions.length - 2]) ?? null;
}
export function latestIntent(p: Project | null) { return p?.versions[p.versions.length - 1]?.intent ?? null; }
