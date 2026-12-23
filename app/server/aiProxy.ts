import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { DESIGN_SCHEMA, buildDesignerPrompt } from '../src/engine/designer';
import { callModel, friendlyError, providerLabel, providerLabelWithFallback, readAiConfig, type AiConfig } from './providers';

/**
 * Local AI proxy, mounted on the Vite dev/preview server at /api/ai/*.
 * OFF unless .env.local sets KW_AI_PROVIDER (codex | openai | anthropic | ollama); see .env.example and server/providers.ts.
 * Keys and logins stay in this Node process; the browser only receives model output and a provider label.
 */

type Env = Record<string, string>;
const DESIGN_SYSTEM = buildDesignerPrompt();
const calls: number[] = [];

function readBody(req: IncomingMessage, limit = 600_000): Promise<string> {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > limit) { reject(new Error('Request too large')); req.destroy(); } });
    req.on('end', () => resolve(s));
    req.on('error', reject);
  });
}

const send = (res: ServerResponse, code: number, body: unknown) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); };

/** Only the app's own pages may call the proxy (stops other websites from spending the account via localhost). */
function sameOrigin(req: IncomingMessage) {
  const o = req.headers.origin;
  if (!o) return true;
  try { const u = new URL(o); return (u.hostname === '127.0.0.1' || u.hostname === 'localhost') && u.host === req.headers.host; } catch { return false; }
}

const SHORT: Record<string, string> = { codex: 'ChatGPT (Codex)', openai: 'OpenAI API', anthropic: 'Claude', ollama: 'Free local model' };
const option = (c: AiConfig) => ({ id: c.provider, short: c.provider === 'ollama' ? `Free local (${c.model})` : SHORT[c.provider] ?? c.provider, label: providerLabel(c), billed: c.provider === 'anthropic' || c.provider === 'openai' });

export function aiProxy(env: Env): Plugin {
  const cfg = readAiConfig(env);
  // the designers the person can choose between in the app: the configured one and its free fallback
  const choices: AiConfig[] = cfg.provider === 'off' ? [] : [cfg, ...(cfg.fallback ? [cfg.fallback] : [])];
  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/ai/')) return next();
    if (!sameOrigin(req)) return send(res, 403, { error: 'Cross-origin requests are not allowed.' });
    if (req.url === '/api/ai/status' && req.method === 'GET') {
      return send(res, 200, { provider: cfg.provider, model: cfg.provider === 'off' ? null : cfg.model, label: providerLabelWithFallback(cfg), billed: cfg.provider === 'anthropic' || cfg.provider === 'openai', maxPerHour: cfg.maxPerHour, options: choices.map(option) });
    }
    if (req.url === '/api/ai/design' && req.method === 'POST') {
      if (cfg.provider === 'off') return send(res, 409, { error: 'AI is not configured. See .env.example.' });
      const now = Date.now();
      while (calls.length && now - calls[0] > 3_600_000) calls.shift();
      if (calls.length >= cfg.maxPerHour) return send(res, 429, { error: `Local safety cap reached (${cfg.maxPerHour} AI calls per hour). Change KW_AI_MAX_CALLS_PER_HOUR in .env.local.` });
      try {
        // the browser builds the designer message (request + current script + inventory summary + engine feedback)
        const body = JSON.parse(await readBody(req)) as { message?: unknown; provider?: unknown };
        // an explicit choice uses only that designer (no silent fallback); the default keeps its free fallback
        const use = choices.find((c) => c.provider === body.provider && c !== cfg) ?? cfg;
        const message = typeof body.message === 'string' ? body.message.slice(0, 500_000) : '';
        if (!message.trim()) return send(res, 400, { error: 'Empty request.' });
        calls.push(now);
        const gone = new AbortController(); // the page stopped waiting: stop the model too
        res.on('close', () => { if (!res.writableEnded) gone.abort(); });
        const out = await callModel(use, DESIGN_SYSTEM, message, DESIGN_SCHEMA as unknown as Record<string, unknown>, gone.signal);
        return send(res, 200, { design: out.json, model: out.model, usage: out.usage, provider: use.provider });
      } catch (e) {
        return send(res, 502, { error: friendlyError(e) });
      }
    }
    return send(res, 404, { error: 'Not found' });
  };
  return {
    name: 'kitmi-ai-proxy',
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); },
  };
}
