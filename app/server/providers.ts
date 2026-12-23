import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

/**
 * Model providers for the local AI proxy. Each takes a system prompt, a user message and a JSON Schema,
 * and returns the parsed JSON object the model produced. Keys and logins stay in this Node process.
 *
 *   codex     -> the Codex CLI signed in with the user's ChatGPT account (`codex login`). Uses the ChatGPT plan's
 *                Codex allowance; no API key and no separate bill. Slower (it starts an agent per request).
 *   openai    -> OpenAI API with OPENAI_API_KEY (platform.openai.com; pay-as-you-go, separate from ChatGPT plans).
 *   anthropic -> Claude via the official SDK (ANTHROPIC_API_KEY or an `ant auth login` profile).
 *   ollama    -> an open-source model served locally by Ollama (free).
 */

export type Provider = 'off' | 'codex' | 'openai' | 'anthropic' | 'ollama';
type Env = Record<string, string>;

export interface AiConfig {
  provider: Provider;
  model: string; // '' = the provider's own default (codex)
  effort: 'low' | 'medium' | 'high';
  ollamaUrl: string;
  maxPerHour: number;
  timeoutMs: number;
  anthropicKey?: string;
  openaiKey?: string;
  ollamaNumCtx: number;
  /** Free local model tried when the main one fails (limits, outages). Only Ollama is allowed: a fallback never bills. */
  fallback?: AiConfig;
}

export function readAiConfig(env: Env): AiConfig {
  const p = (env.KW_AI_PROVIDER ?? 'off').trim().toLowerCase();
  const provider: Provider = p === 'claude' ? 'anthropic' : p === 'chatgpt' ? 'codex' : (['codex', 'openai', 'anthropic', 'ollama'] as const).find((x) => x === p) ?? 'off';
  const effort = (['low', 'medium', 'high'] as const).find((e) => e === env.KW_AI_EFFORT) ?? 'medium';
  const model = provider === 'ollama' ? (env.OLLAMA_MODEL || 'qwen3:8b')
    : provider === 'anthropic' ? (env.KW_AI_MODEL || 'claude-opus-5-5')
    : provider === 'openai' ? (env.KW_AI_MODEL || 'gpt-5')
    : (env.KW_AI_MODEL || '');
  return {
    provider, model, effort,
    ollamaUrl: (env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, ''),
    maxPerHour: Math.max(1, Number(env.KW_AI_MAX_CALLS_PER_HOUR) || 60),
    // a normal answer takes 30 to 80 s; a local model may need far longer
    timeoutMs: Math.max(30, Number(env.KW_AI_TIMEOUT_SECONDS) || (provider === 'ollama' ? 300 : 180)) * 1000,
    anthropicKey: env.ANTHROPIC_API_KEY || undefined,
    openaiKey: env.OPENAI_API_KEY || undefined,
    ollamaNumCtx: Math.max(4096, Number(env.OLLAMA_NUM_CTX) || 16384),
    fallback: provider !== 'ollama' && provider !== 'off' && (env.KW_AI_FALLBACK ?? '').trim().toLowerCase() === 'ollama'
      ? readAiConfig({ ...env, KW_AI_PROVIDER: 'ollama', KW_AI_FALLBACK: '' })
      : undefined,
  };
}

export const providerLabel = (c: AiConfig) =>
  c.provider === 'codex' ? `ChatGPT via Codex${c.model ? ` (${c.model})` : ''}`
    : c.provider === 'openai' ? `OpenAI API (${c.model})`
    : c.provider === 'anthropic' ? `Claude (${c.model})`
    : c.provider === 'ollama' ? `open-source model ${c.model} via Ollama` : 'off';

export const providerLabelWithFallback = (c: AiConfig) =>
  providerLabel(c) + (c.fallback ? `, falls back to ${providerLabel(c.fallback)}` : '');

export interface ModelResult { json: unknown; model: string; usage: { input: number; output: number } }
type Schema = Record<string, unknown>;

/** `signal` stops the model as well (the person pressed Stop or closed the page), so it does not keep using the account. */
export async function callModel(cfg: AiConfig, system: string, user: string, schema: Schema, signal?: AbortSignal): Promise<ModelResult> {
  try {
    return await callOne(cfg, system, user, schema, signal);
  } catch (e) {
    if (!cfg.fallback || signal?.aborted) throw e;
    const why = friendlyError(e).split('\n')[0].slice(0, 160);
    const out = await callOne(cfg.fallback, system, user, schema, signal).catch((e2: unknown) => {
      throw new Error(`${providerLabel(cfg)} failed: ${why}. The free fallback failed too: ${friendlyError(e2)}`);
    });
    return { ...out, model: `${out.model} via Ollama (fallback: ${providerLabel(cfg)} failed: ${why})` };
  }
}

async function callOne(cfg: AiConfig, system: string, user: string, schema: Schema, signal?: AbortSignal): Promise<ModelResult> {
  switch (cfg.provider) {
    case 'codex': return callCodex(cfg, system, user, schema, signal);
    case 'openai': return callOpenAI(cfg, system, user, schema, signal);
    case 'anthropic': return callAnthropic(cfg, system, user, schema, signal);
    case 'ollama': return callOllama(cfg, system, user, schema, signal);
    default: throw new Error('AI is not configured. See .env.example.');
  }
}

const parse = (text: string) => {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t) as unknown; } catch { throw new Error(`Model reply was not valid JSON: ${t.slice(0, 160)}`); }
};

// ---------------------------------------------------------------- Codex CLI (ChatGPT sign-in)
/** On Windows the CLI runs inside a shell, and killing only the shell leaves the CLI working. */
function killTree(child: ChildProcess) {
  if (process.platform === 'win32' && child.pid) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('error', () => child.kill());
  else child.kill();
}

function callCodex(cfg: AiConfig, system: string, user: string, schema: Schema, signal?: AbortSignal): Promise<ModelResult> {
  if (signal?.aborted) return Promise.reject(new Error('Stopped.'));
  // Runs in an empty temp folder, read-only sandbox, nothing persisted: the agent only has to answer.
  const dir = mkdtempSync(join(tmpdir(), 'kitmi-codex-'));
  const schemaFile = join(dir, 'schema.json');
  const outFile = join(dir, 'answer.json');
  writeFileSync(schemaFile, JSON.stringify(schema));
  const args = ['exec', '--sandbox', 'read-only', '--skip-git-repo-check', '--ephemeral', '--color', 'never', '-C', dir,
    '--output-schema', schemaFile, '-o', outFile, ...(cfg.model ? ['-m', cfg.model] : []), '-'];
  const prompt = `${system}\n\nAnswer directly with the JSON object only. Do not run commands or read files; everything you need is here.\n\n${user}`;
  return new Promise((resolve, reject) => {
    const child = spawn('codex', args, { shell: process.platform === 'win32', windowsHide: true });
    let err = '';
    const timer = setTimeout(() => { killTree(child); reject(new Error(`Codex took longer than ${cfg.timeoutMs / 1000}s.`)); }, cfg.timeoutMs);
    const stop = () => { clearTimeout(timer); killTree(child); reject(new Error('Stopped.')); };
    signal?.addEventListener('abort', stop, { once: true });
    child.stderr.on('data', (d) => { err += d; if (err.length > 20000) err = err.slice(-20000); });
    child.stdout.resume();
    child.on('error', (e) => { clearTimeout(timer); reject(new Error(`Could not start Codex (${e.message}). Is the Codex CLI installed?`)); });
    child.on('close', (code) => {
      clearTimeout(timer); signal?.removeEventListener('abort', stop);
      try {
        const text = (() => { try { return readFileSync(outFile, 'utf8'); } catch { return ''; } })();
        if (!text.trim()) {
          const hint = /log ?in|auth|unauthori[sz]ed/i.test(err) ? ' Run `codex login` and sign in with ChatGPT.' : /usage limit|rate limit/i.test(err) ? ' Your ChatGPT plan\'s Codex limit was reached; wait for it to reset.' : '';
          return reject(new Error(`Codex returned no answer (exit ${code}).${hint} ${err.trim().split('\n').slice(-2).join(' ')}`.slice(0, 400)));
        }
        resolve({ json: parse(text), model: cfg.model || 'Codex default', usage: { input: 0, output: 0 } });
      } catch (e) { reject(e); } finally { rmSync(dir, { recursive: true, force: true }); }
    });
    child.stdin.on('error', () => {}); // stopped before it read the prompt; 'close' reports it
    child.stdin.end(prompt);
  });
}

// ---------------------------------------------------------------- OpenAI API (key)
async function callOpenAI(cfg: AiConfig, system: string, user: string, schema: Schema, signal?: AbortSignal): Promise<ModelResult> {
  if (!cfg.openaiKey) throw new Error('Set OPENAI_API_KEY in .env.local (from platform.openai.com).');
  const client = new OpenAI({ apiKey: cfg.openaiKey, timeout: cfg.timeoutMs });
  const res = await client.responses.create({
    model: cfg.model,
    instructions: system,
    input: user,
    text: { format: { type: 'json_schema', name: 'design', schema, strict: true } },
  }, { signal });
  return { json: parse(res.output_text), model: res.model, usage: { input: res.usage?.input_tokens ?? 0, output: res.usage?.output_tokens ?? 0 } };
}

// ---------------------------------------------------------------- Claude
async function callAnthropic(cfg: AiConfig, system: string, user: string, schema: Schema, signal?: AbortSignal): Promise<ModelResult> {
  const client = new Anthropic({ ...(cfg.anthropicKey ? { apiKey: cfg.anthropicKey } : {}), timeout: cfg.timeoutMs });
  const stream = client.beta.messages.stream({
    model: cfg.model,
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // on a safety decline the API retries on a suitable fallback model inside the same call
    output_config: { effort: cfg.effort, format: { type: 'json_schema', schema } },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  }, { signal });
  const res = await stream.finalMessage();
  if (res.stop_reason === 'refusal') throw new Error('The model declined this request.');
  if (res.stop_reason === 'max_tokens') throw new Error('The model reply was cut off.');
  const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  return { json: parse(text), model: res.model, usage: { input: res.usage.input_tokens, output: res.usage.output_tokens } };
}

// ---------------------------------------------------------------- Ollama (local open-source)
async function callOllama(cfg: AiConfig, system: string, user: string, schema: Schema, signal?: AbortSignal): Promise<ModelResult> {
  const r = await fetch(`${cfg.ollamaUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: cfg.model, stream: false, format: schema, options: { temperature: 0.4, num_ctx: cfg.ollamaNumCtx }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.any([AbortSignal.timeout(cfg.timeoutMs), ...(signal ? [signal] : [])]),
  }).catch((e: unknown) => { if (e instanceof Error && e.name === 'TimeoutError') throw new Error(`The local model took longer than ${cfg.timeoutMs / 1000}s.`); throw new Error(`Could not reach Ollama at ${cfg.ollamaUrl}. Is it running?`); });
  if (!r.ok) throw new Error(`Ollama returned ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = (await r.json()) as { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number };
  return { json: parse(j.message?.content ?? ''), model: cfg.model, usage: { input: j.prompt_eval_count ?? 0, output: j.eval_count ?? 0 } };
}

export function friendlyError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'Claude rejected the credentials. Check ANTHROPIC_API_KEY in .env.local (or run `ant auth login`).';
  if (e instanceof OpenAI.AuthenticationError) return 'OpenAI rejected the API key. Check OPENAI_API_KEY in .env.local.';
  if (e instanceof Anthropic.RateLimitError || e instanceof OpenAI.RateLimitError) return 'Rate limit or quota reached. Wait and try again (no paid overage is used).';
  if (e instanceof Anthropic.APIError || e instanceof OpenAI.APIError) return `API error ${e.status ?? ''}: ${e.message}`.slice(0, 300);
  return e instanceof Error ? e.message.slice(0, 400) : 'Unknown error';
}
