import { readFileSync } from 'node:fs';
import { responseToIntent, critique } from '../src/engine/designer';
import { generateDesign } from '../src/engine/generate';
import { emptyInventory } from '../src/engine/inventory';
import { DEFAULT_PRICING } from '../src/engine/pricing';
for (const f of process.argv.slice(2)) {
  const a = JSON.parse(readFileSync(f, 'utf8'));
  const it = responseToIntent(a, null).intent;
  const r = generateDesign(it, emptyInventory(), DEFAULT_PRICING);
  console.log('==', f.split('/').pop(), r.pieces, '\n  ' + critique(r).join('\n  '));
}
