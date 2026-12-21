import type { DesignIntent } from '../engine/types';
import type { Stock } from '../engine/decompose';
import { buildDesignerMessage, responseToIntent } from '../engine/designer';

/** Talks to the local proxy in server/aiProxy.ts. The browser never sees an API key or login. */

export interface AiStatus { provider: 'off' | 'codex' | 'openai' | 'anthropic' | 'ollama'; model: string | null; label: string; billed: boolean; maxPerHour: number }

export async function fetchAiStatus(): Promise<AiStatus | null> {
  try {
    const r = await fetch('/api/ai/status');
    if (!r.ok) return null;
    const j = (await r.json()) as AiStatus;
    return j.provider === 'off' ? null : j;
  } catch { return null; } // static hosting / file:// / proxy absent -> no designer
}

export const aiLabel = (s: AiStatus) => s.label;

export async function aiDesign(text: string, current: DesignIntent | null, stock: Stock | null, feedback?: string) {
  const message = buildDesignerMessage(text, current, stock, feedback);
  const r = await fetch('/api/ai/design', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message }) });
  const j = (await r.json().catch(() => ({}))) as { design?: unknown; model?: string; error?: string };
  if (!r.ok || !j.design) throw new Error(j.error ?? `AI proxy returned ${r.status}`);
  return { ...responseToIntent(j.design, current), model: j.model ?? '' };
}
