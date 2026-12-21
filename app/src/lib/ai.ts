import type { DesignIntent } from '../engine/types';
import { planToOutcome } from '../engine/aiPlan';
import type { ParseOutcome } from '../engine/parser';

/** Talks to the optional local proxy in server/aiProxy.ts. The browser never sees an API key. */

export interface AiStatus { provider: 'off' | 'anthropic' | 'ollama'; model: string | null; billed: boolean; maxPerHour: number }

export async function fetchAiStatus(): Promise<AiStatus | null> {
  try {
    const r = await fetch('/api/ai/status');
    if (!r.ok) return null;
    const j = (await r.json()) as AiStatus;
    return j.provider === 'off' ? null : j;
  } catch { return null; } // static hosting / file:// / proxy absent -> rule-based only
}

export const aiLabel = (s: AiStatus) => (s.provider === 'anthropic' ? `Claude (${s.model})` : `open-source model ${s.model} via Ollama`);

export async function aiInterpret(text: string, current: DesignIntent | null): Promise<ParseOutcome & { model: string }> {
  const r = await fetch('/api/ai/interpret', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, current }) });
  const j = (await r.json().catch(() => ({}))) as { plan?: unknown; model?: string; error?: string };
  if (!r.ok || !j.plan) throw new Error(j.error ?? `AI proxy returned ${r.status}`);
  return { ...planToOutcome(j.plan, current, text), model: j.model ?? '' };
}
