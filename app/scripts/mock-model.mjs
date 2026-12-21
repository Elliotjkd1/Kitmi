// Zero-cost stand-in for an AI designer, speaking Ollama's /api/chat protocol on port 11999.
// It is NOT a model: it returns fixed scripts chosen by keywords, so the browser checks can run without
// using any account. Used by scripts/smoke.mjs (which starts it automatically).
import http from 'node:http';
import { readFileSync } from 'node:fs';
// MOCK_DESIGN_FILE=path replays a saved designer answer (e.g. a real model's output) for every new request.
const REPLAY = process.env.MOCK_DESIGN_FILE ? JSON.parse(readFileSync(process.env.MOCK_DESIGN_FILE, 'utf8')) : null;

const O = (op, label, color, x, y, z, w = 1, h = 1, d = 1, extra = {}) => ({ op, x, y, z, w, h, d, x2: 0, z2: 0, r: 0, color, style: '', hollow: false, label, ...extra });
const house = (roof = 'Dark Bluish Gray') => [
  O('base', 'garden base', 'Green', 0, 0, 0, 2),
  O('box', 'cottage walls', 'White', 0, 0, 0, 12, 7, 8, { hollow: true }),
  O('paint', 'front door', 'Reddish Brown', 5, 0, 7, 2, 4, 1),
  O('paint', 'front window', 'Trans-Clear', 1, 2, 7, 2, 2, 1),
  O('paint', 'front window', 'Trans-Clear', 9, 2, 7, 2, 2, 1),
  O('roof', 'roof', roof, 0, 7, 0, 12, 0, 8, { style: 'gable_x', hollow: true }),
  O('box', 'chimney', 'Dark Red', 9, 7, 2, 2, 6, 2),
];
const design = (over = {}) => ({ reply: '', title: 'Mock cottage', summary: 'Fixed test script from the mock designer.', mode: 'market', budget: 0, budgetScope: 'total', targetPieces: 0, partSize: 'small', smoothTops: false, ops: house(), ...over });

function answer(user) {
  const req = (user.match(/Customer request: (.*)/) ?? [])[1]?.toLowerCase() ?? '';
  const curM = user.match(/Current design \(edit this\): (\{.*\})/);
  const cur = curM ? JSON.parse(curM[1]) : null;
  if (REPLAY && !cur) return REPLAY;
  if (/what is love|asdf/.test(req)) return design({ reply: 'What would you like me to build?', ops: [] });
  if (/only the (pieces|bricks) i (already )?own|only my bricks/.test(req)) return design({ title: 'Mock owned build', mode: 'owned', ops: [O('box', 'small wall', 'Red', 0, 0, 0, 4, 2, 2)] });
  if (/buy the rest|plus missing/.test(req)) return design({ mode: 'hybrid' });
  const budget = req.match(/under \$(\d+)/);
  if (budget) return design({ budget: Number(budget[1]) });
  if (cur && /smooth|tiled/.test(req)) return { ...design(), ...cur, smoothTops: true };
  if (cur && /studs again/.test(req)) return { ...design(), ...cur, smoothTops: false };
  if (cur && /roof.*red|red roof/.test(req)) return { ...design(), ...cur, ops: cur.ops.map((o) => (o.op === 'roof' ? { ...o, color: 'Red' } : o)) };
  if (cur && /taller/.test(req)) return { ...design(), ...cur, ops: cur.ops.map((o) => (o.label === 'cottage walls' ? { ...o, h: o.h + 3 } : o.op === 'roof' || o.label === 'chimney' ? { ...o, y: o.y + 3 } : o)) };
  return design();
}

http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => (b += c));
  req.on('end', () => {
    const j = JSON.parse(b);
    const user = j.messages?.find((m) => m.role === 'user')?.content ?? '';
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ message: { content: JSON.stringify(answer(user)) }, prompt_eval_count: 1, eval_count: 1 }));
  });
}).listen(11999, '127.0.0.1', () => console.log('mock designer on 11999'));
