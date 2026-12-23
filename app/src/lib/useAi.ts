import { useEffect, useSyncExternalStore } from 'react';
import { chosenOption, fetchAiStatus, saveModel, type AiOption, type AiStatus } from './ai';

/** Which designers are connected, shared by the room and the Prices page. */
interface Snap { checked: boolean; status: AiStatus | null; model: AiOption | null }
let snap: Snap = { checked: false, status: null, model: null };
const listeners = new Set<() => void>();
const set = (status: AiStatus | null) => { snap = { checked: true, status, model: status ? chosenOption(status) : null }; listeners.forEach((f) => f()); };

export async function refreshAi(signal?: AbortSignal) { const s = await fetchAiStatus(signal); if (!signal?.aborted) set(s); return snap; }
export function pickModel(id: string) { saveModel(id); set(snap.status); }

export function useAi(): Snap {
  useEffect(() => { if (!snap.checked) void refreshAi(); }, []);
  return useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => snap);
}

export const billingNote = (o: AiOption) => o.billed ? 'Billed per request on your API account' : o.id === 'codex' ? 'Uses your ChatGPT plan’s Codex allowance' : o.id === 'ollama' ? 'Runs on this computer, free (needs Ollama)' : '';
