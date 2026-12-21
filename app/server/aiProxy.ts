import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import Anthropic from '@anthropic-ai/sdk';
import { AI_PLAN_SCHEMA, buildSystemPrompt, buildUserMessage } from '../src/engine/aiPlan';
import type { DesignIntent } from '../src/engine/types';

/**
 * Optional local AI proxy, mounted on the Vite dev/preview server at /api/ai/*.
 *
 * OFF unless .env.local sets KW_AI_PROVIDER. Keys stay in this Node process and are never sent to the browser.
 *   KW_AI_PROVIDER=anthropic  -> Claude via the official SDK (ANTHROPIC_API_KEY, or an `ant auth login` profile). Billed to the user's account.
 *   KW_AI_PROVIDER=ollama     -> an open-source model served locally by Ollama (free, no account).
 * The browser only ever receives the validated-later plan JSON, plus provider/model names for the UI label.
 */

type Env = Record<string, string>;
export interface AiConfig { provider: 'off' | 'anthropic' | 'ollama'; model: string; effort: 'low' | 'medium' | 'high'; ollamaUrl: string; maxPerHour: number; apiKey?: string }

export function readAiConfig(env: Env): AiConfig {
  const p = (env.KW_AI_PROVIDER ?? 'off').trim().toLowerCase();
  const provider = p === 'anthropic' || p === 'claude' ? 'anthropic' : p === 'ollama' ? 'ollama' : 'off';
  const effort = (['low', 'medium', 'high'] as const).find((e) => e === env.KW_AI_EFFORT) ?? 'low';
  return {
    provider,
    model: provider === 'ollama' ? (env.OLLAMA_MODEL || 'qwen3:8b') : (env.KW_AI_MODEL || 'claude-opus-5-5'),
    effort,
    ollamaUrl: (env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, ''),
    maxPerHour: Math.max(1, Number(env.KW_AI_MAX_CALLS_PER_HOUR) || 60),
    apiKey: env.ANTHROPIC_API_KEY || undefined,
  };
}

const SYSTEM = buildSystemPrompt();
const calls: number[] = [];

async function callAnthropic(cfg: AiConfig, user: string) {
  const client = new Anthropic(cfg.apiKey ? { apiKey: cfg.apiKey } : {});
  const res = await client.beta.messages.create({
    model: cfg.model,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // on a safety decline the API retries on a suitable fallback model inside the same call
    output_config: { effort: cfg.effort, format: { type: 'json_schema', schema: AI_PLAN_SCHEMA as unknown as Record<string, unknown> } },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  });
  if (res.stop_reason === 'refusal') throw new Error('The model declined this request.');
  if (res.stop_reason === 'max_tokens') throw new Error('The model reply was cut off.');
  const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  return { plan: JSON.parse(text) as unknown, usage: { input: res.usage.input_tokens, output: res.usage.output_tokens, cacheRead: res.usage.cache_read_input_tokens ?? 0 }, model: res.model };
}

async function callOllama(cfg: AiConfig, user: string) {
  const r = await fetch(`${cfg.ollamaUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: cfg.model, stream: false, format: AI_PLAN_SCHEMA, options: { temperature: 0 }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!r.ok) throw new Error(`Ollama returned ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = (await r.json()) as { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number };
  return { plan: JSON.parse(j.message?.content ?? '') as unknown, usage: { input: j.prompt_eval_count ?? 0, output: j.eval_count ?? 0, cacheRead: 0 }, model: cfg.model };
}

function readBody(req: IncomingMessage, limit = 64_000): Promise<string> {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > limit) { reject(new Error('Request too large')); req.destroy(); } });
    req.on('end', () => resolve(s));
    req.on('error', reject);
  });
}

const send = (res: ServerResponse, code: number, body: unknown) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); };

/** Only the app's own pages may call the proxy (stops other websites from spending the key via localhost). */
function sameOrigin(req: IncomingMessage) {
  const o = req.headers.origin;
  if (!o) return true;
  try { const u = new URL(o); return (u.hostname === '127.0.0.1' || u.hostname === 'localhost') && u.host === req.headers.host; } catch { return false; }
}

export function aiProxy(env: Env): Plugin {
  const cfg = readAiConfig(env);
  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/ai/')) return next();
    if (!sameOrigin(req)) return send(res, 403, { error: 'Cross-origin requests are not allowed.' });
    if (req.url === '/api/ai/status' && req.method === 'GET') {
      return send(res, 200, { provider: cfg.provider, model: cfg.provider === 'off' ? null : cfg.model, billed: cfg.provider === 'anthropic', maxPerHour: cfg.maxPerHour });
    }
    if (req.url === '/api/ai/interpret' && req.method === 'POST') {
      if (cfg.provider === 'off') return send(res, 409, { error: 'AI is not configured. See .env.example.' });
      const now = Date.now();
      while (calls.length && now - calls[0] > 3_600_000) calls.shift();
      if (calls.length >= cfg.maxPerHour) return send(res, 429, { error: `Local safety cap reached (${cfg.maxPerHour} AI calls per hour). Change KW_AI_MAX_CALLS_PER_HOUR in .env.local.` });
      try {
        const body = JSON.parse(await readBody(req)) as { text?: unknown; current?: unknown };
        const text = typeof body.text === 'string' ? body.text.slice(0, 2000) : '';
        if (!text.trim()) return send(res, 400, { error: 'Empty request.' });
        calls.push(now);
        const user = buildUserMessage(text, (body.current ?? null) as DesignIntent | null);
        const out = cfg.provider === 'anthropic' ? await callAnthropic(cfg, user) : await callOllama(cfg, user);
        return send(res, 200, { ...out, provider: cfg.provider });
      } catch (e) {
        const msg = e instanceof Anthropic.AuthenticationError ? 'Claude rejected the credentials. Check ANTHROPIC_API_KEY in .env.local (or run `ant auth login`).'
          : e instanceof Anthropic.RateLimitError ? 'Claude rate limit hit. Try again shortly.'
          : e instanceof Anthropic.APIError ? `Claude API error ${e.status ?? ''}: ${e.message}`.slice(0, 300)
          : e instanceof TypeError && cfg.provider === 'ollama' ? `Could not reach Ollama at ${cfg.ollamaUrl}. Is it running?`
          : e instanceof Error ? e.message.slice(0, 300) : 'Unknown error';
        return send(res, 502, { error: msg });
      }
    }
    return send(res, 404, { error: 'Not found' });
  };
  return {
    name: 'kitwright-ai-proxy',
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); },
  };
}
