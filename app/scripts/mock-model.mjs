// Zero-cost stand-in for Ollama on port 11999: always returns one fixed plan (a small red car). Used by scripts/ai-smoke.mjs.
import http from 'node:http';
const plan = { action: 'new', clarification: '', mode: 'market', budget: 0, budgetScope: 'total', allowColorSubstitution: true, unsupported: ['dragon'], summary: 'Mock: a small red car.',
  subjects: [{ type: 'car', scale: 0.75, relation: 'primary', label: 'Car', text: '', colors: [{ role: 'body', color: 'Red' }], params: [], features: [] }] };
http.createServer((req, res) => { let b=''; req.on('data', c => b += c); req.on('end', () => {
  const j = JSON.parse(b); console.log('got model', j.model, 'format?', !!j.format, 'sys chars', j.messages[0].content.length);
  res.setHeader('content-type','application/json'); res.end(JSON.stringify({ message: { content: JSON.stringify(plan) }, prompt_eval_count: 1500, eval_count: 120 })); }); }).listen(11999, '127.0.0.1');
