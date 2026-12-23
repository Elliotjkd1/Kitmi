// Zero-cost stand-in for an AI designer, speaking Ollama's /api/chat protocol on port 11999.
// It is NOT a model: it returns fixed scripts chosen by keywords, so the browser checks can run without
// using any account. Used by scripts/smoke.mjs (which starts it automatically).
import http from 'node:http';
import { readFileSync } from 'node:fs';
// MOCK_DESIGN_FILE=path replays a saved designer answer (e.g. a real model's output) for every new request.
const CREST = JSON.parse(readFileSync(new URL('./fixtures/emblem.json', import.meta.url), 'utf8')); // a hand-drawn test crest (fixtures/make-emblem.mjs)
const REPLAY = process.env.MOCK_DESIGN_FILE ? JSON.parse(readFileSync(process.env.MOCK_DESIGN_FILE, 'utf8')) : null;

const O = (op, label, color, x, y, z, w = 1, h = 1, d = 1, extra = {}) => ({ op, x, y, z, w, h, d, x2: 0, z2: 0, r: 0, color, color2: '', part: '', style: '', hollow: false, label, ...extra });
const D = (label, part, color, x, y, z, facing = 'S', color2 = '') => O('part', label, color, x, y, z, 1, 1, 1, { part, style: facing, color2 });
const house = (roof = 'Dark Bluish Gray') => [
  O('base', 'garden base', 'Green', 0, 0, 0, 2),
  O('box', 'cottage walls', 'White', 0, 0, 0, 12, 7, 8, { hollow: true }),
  D('front door', 'door', 'Reddish Brown', 4, 0, 7, 'S', 'Dark Green'),
  D('front window', 'window_small', 'White', 1, 2, 7),
  D('front window', 'window_small', 'White', 9, 2, 7),
  O('box', 'flower box', 'Reddish Brown', 9, 0, 8, 2, 2, 1),
  D('flower', 'flower', 'Bright Pink', 9, 2, 8), D('flower', 'flower', 'Yellow', 10, 2, 8),
  O('roof', 'roof', roof, 0, 7, 0, 12, 0, 8, { style: 'gable_x', hollow: true }),
  O('box', 'chimney', 'Dark Red', 9, 7, 2, 2, 6, 2),
];
const PLAN = { definingFeatures: ['real four-pane door', 'two windows', 'flower box'], scale: 'minifigure scale', silhouette: 'one-storey cottage with a gable roof', palette: ['White walls', 'Dark Bluish Gray roof', 'Reddish Brown trim'], focalPoint: 'flower box by the door', passes: ['structure', 'details'] };
const design = (over = {}) => ({ reply: '', plan: PLAN, title: 'Mock cottage', summary: 'Fixed test script from the mock designer.', mode: 'market', budget: 0, budgetScope: 'total', targetPieces: 0, partSize: 'small', smoothTops: false, ops: house(), ...over });

function answer(user) {
  const req = (user.match(/Customer request: (.*)/) ?? [])[1]?.toLowerCase() ?? '';
  const curM = user.match(/Current design \(edit this\): (\{.*\})/);
  const cur = curM ? JSON.parse(curM[1]) : null;
  if (REPLAY) return REPLAY; // replays (including revision requests) always return the saved answer
  if (/what is love|asdf/.test(req)) return design({ reply: 'What would you like me to build?', ops: [] });
  if (/only the (pieces|bricks) i (already )?own|only my bricks/.test(req)) return design({ title: 'Mock owned build', mode: 'owned', ops: [O('box', 'small wall', 'Red', 0, 0, 0, 4, 2, 2)] });
  if (/buy the rest|plus missing/.test(req)) return design({ mode: 'hybrid' });
  if (!cur && /crest|emblem|logo/.test(req)) return CREST;
  const budget = req.match(/under \$(\d+)/);
  if (budget) return design({ budget: Number(budget[1]) });
  if (cur && /smooth|tiled/.test(req)) return { ...design(), ...cur, smoothTops: true };
  if (cur && /studs again/.test(req)) return { ...design(), ...cur, smoothTops: false };
  if (cur && /roof.*red|red roof/.test(req)) return { ...design(), ...cur, ops: cur.ops.map((o) => (o.op === 'roof' ? { ...o, color: 'Red' } : o)) };
  if (cur && /taller/.test(req)) return { ...design(), ...cur, ops: cur.ops.map((o) => (o.label === 'cottage walls' ? { ...o, h: o.h + 3 } : o.op === 'roof' || o.label === 'chimney' ? { ...o, y: o.y + 3 } : o)) };
  return design();
}

let stopped = 0; // requests given up on before the answer (GET / tells QA)
http.createServer((req, res) => {
  if (req.method === 'GET') { res.end(String(stopped)); return; }
  res.on('close', () => { if (!res.writableEnded) stopped++; });
  let b = '';
  req.on('data', (c) => (b += c));
  req.on('end', () => {
    const j = JSON.parse(b);
    const user = j.messages?.find((m) => m.role === 'user')?.content ?? '';
    res.setHeader('content-type', 'application/json');
    const out = JSON.stringify({ message: { content: JSON.stringify(answer(user)) }, prompt_eval_count: 1, eval_count: 1 });
    const slow = /Customer request: .*\b(take your time|never answer)\b/i.exec(user)?.[1].toLowerCase(); // QA: a slow or stuck designer
    setTimeout(() => res.end(out), slow === 'never answer' ? 600000 : slow ? Number(process.env.MOCK_SLOW_MS ?? 9000) : Number(process.env.MOCK_DELAY_MS ?? 0)); // MOCK_DELAY_MS lets QA see the loading screen
  });
}).listen(11999, '127.0.0.1', () => console.log('mock designer on 11999'));
