import { afterAll, beforeAll, expect, it } from 'vitest';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { callModel, readAiConfig } from './providers';

/** A Codex CLI that never answers and writes a line every 100 ms for as long as it lives. */
const dir = mkdtempSync(join(tmpdir(), 'kitmi-hang-')), log = join(dir, 'alive.txt'), path = process.env.PATH;
beforeAll(() => {
  writeFileSync(join(dir, 'hang.mjs'), `import { appendFileSync } from 'node:fs'; process.stdin.resume(); setInterval(() => appendFileSync(process.argv[2], '.'), 100); setTimeout(() => process.exit(), 20000);`);
  writeFileSync(join(dir, 'codex.cmd'), `@node "%~dp0hang.mjs" "%~dp0alive.txt"\r\n`);
  writeFileSync(join(dir, 'codex'), `#!/bin/sh\nexec node "${join(dir, 'hang.mjs')}" "${log}"\n`); chmodSync(join(dir, 'codex'), 0o755);
  process.env.PATH = dir + delimiter + path;
});
afterAll(() => { process.env.PATH = path; rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
const marks = () => { try { return readFileSync(log, 'utf8').length; } catch { return 0; } };
const alive = async (is: boolean) => { for (let i = 0; i < 40; i++) { const a = marks(); await rest(400); if ((marks() > a) === is) return true; } return false; };
const cfg = { ...readAiConfig({ KW_AI_PROVIDER: 'codex', KW_AI_FALLBACK: 'ollama' }) };

it('a Codex that never answers is ended at the time limit, not left running', async () => {
  const call = expect(callModel({ ...cfg, fallback: undefined, timeoutMs: 3000 }, 's', 'u', {})).rejects.toThrow(/took longer than 3s/);
  expect(await alive(true)).toBe(true);
  await call;
  expect(await alive(false)).toBe(true);
}, 30000);

it('stopping ends Codex straight away and does not start the fallback', async () => {
  const stop = new AbortController();
  const call = expect(callModel(cfg, 's', 'u', {}, stop.signal)).rejects.toThrow(/^Stopped\.$/);
  expect(await alive(true)).toBe(true);
  stop.abort();
  await call;
  expect(await alive(false)).toBe(true);
}, 30000);
