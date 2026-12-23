import type { DesignIntent } from '../engine/types';
import type { Stock } from '../engine/decompose';
import { buildDesignerMessage, responseToIntent } from '../engine/designer';

/** Talks to the local proxy in server/aiProxy.ts. The browser never sees an API key or login. */

export interface AiStatus { provider: 'off' | 'codex' | 'openai' | 'anthropic' | 'ollama'; model: string | null; label: string; billed: boolean; maxPerHour: number; options?: AiOption[] }
export interface AiOption { id: AiStatus['provider']; short: string; label: string; billed: boolean }

const MODEL_KEY = 'kitmi:model';
export const savedModel = () => { try { return localStorage.getItem(MODEL_KEY) ?? ''; } catch { return ''; } };
export const saveModel = (id: string) => { try { localStorage.setItem(MODEL_KEY, id); } catch { /* private mode */ } };
/** The option the person picked, if it is still offered; otherwise the configured default. */
export const chosenOption = (s: AiStatus): AiOption => s.options?.find((o) => o.id === savedModel()) ?? s.options?.[0] ?? { id: s.provider, short: s.label, label: s.label, billed: s.billed };

export async function fetchAiStatus(signal?: AbortSignal): Promise<AiStatus | null> {
  try {
    const r = await fetch('/api/ai/status', { signal });
    if (!r.ok) return null;
    const j = (await r.json()) as AiStatus;
    return j.provider === 'off' ? null : j;
  } catch { return null; } // static hosting / file:// / proxy absent -> no designer
}

export const aiLabel = (s: AiStatus) => s.label;

export async function aiDesign(text: string, current: DesignIntent | null, stock: Stock | null, feedback?: string, provider?: string, signal?: AbortSignal) {
  const message = buildDesignerMessage(text, current, stock, feedback);
  const r = await fetch('/api/ai/design', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, provider }), signal });
  const j = (await r.json().catch(() => ({}))) as { design?: unknown; model?: string; error?: string };
  if (!r.ok || !j.design) throw new Error(j.error ?? `AI proxy returned ${r.status}`);
  return { ...responseToIntent(j.design, current), model: j.model ?? '' };
}
