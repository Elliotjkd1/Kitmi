import { loadEnv } from 'vite';
import { callModel, readAiConfig } from '../server/providers';
const cfg = readAiConfig(loadEnv('development', process.cwd(), ''));
const schema = { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false };
callModel(cfg, 'Reply with JSON only.', 'Return {"ok": true}.', schema)
  .then((r) => console.log('OK', r.model, JSON.stringify(r.json)))
  .catch((e) => console.log('FAIL', String(e?.message ?? e).slice(0, 400)));
