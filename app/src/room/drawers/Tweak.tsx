import { useState } from 'react';
import { colorName } from '../../engine/catalog';
import type { DesignResult } from '../../engine/generate';
import { SUPPLIERS } from '../../engine/pricing';
import type { DesignIntent, InventoryMode } from '../../engine/types';
import { MODES, have, toBuy } from '../../lib/facts';
import { go } from '../../lib/route';
import { useStore } from '../../state/store';
import { Field, Rail, Slider, StudSwitch } from '../../ui';

const MODE_NOTE: Record<InventoryMode, string> = { market: 'complete kit', owned: 'only my bricks', hybrid: 'my bricks + missing pieces' };

export default function Tweak({ result, intent, onChange }: { result: DesignResult; intent: DesignIntent; onChange: (i: DesignIntent, label: string) => void }) {
  const { state: { pricing }, dispatch } = useStore();
  const buy = toBuy(result), mine = have(result);
  const [target, setTarget] = useState<number | null>(null); // while the slider is held
  const [budget, setBudget] = useState<string | null>(null); // while typing
  const small = intent.partSize !== 'mixed', shown = target ?? intent.targetPieces;
  const commitTarget = (n: number) => { setTarget(null); if (n !== intent.targetPieces) onChange({ ...intent, targetPieces: n }, `Target set to ${n} pieces (takes effect on the next design request).`); };
  const commitBudget = () => {
    if (budget === null) return;
    const n = Number(budget.replace(/[^\d.]/g, '')), v = n > 0 ? n : undefined;
    setBudget(null);
    if (v !== intent.budget) onChange({ ...intent, budget: v, budgetScope: v ? intent.budgetScope : undefined }, v ? `Budget set to $${v}.` : 'Budget removed.');
  };
  const swaps = result.substitutions.map((s) => `${s.count} ${colorName(s.from)} became ${colorName(s.to)}`).join('; ');
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: '22px 48px', padding: '22px clamp(14px,3vw,40px) 26px' }}>
      <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
        <h2 className="k-h3">Whose bricks?</h2>
        <Rail label="Whose bricks" value={intent.mode} options={MODES} onChange={(m) => { if (m !== intent.mode) onChange({ ...intent, mode: m }, `Mode changed to ${MODE_NOTE[m]}.`); }} />
        <p className="k-sm">{intent.mode === 'market' ? 'Every piece is new. Your own bricks stay in the box.' : intent.mode === 'hybrid' ? `Uses your bricks first. ${buy ? `You would buy ${buy}.` : 'You have every piece.'}` : buy ? `You have ${mine} of ${result.pieces}. Ask for a smaller one, or switch to Mine + new.` : 'You have every piece.'}</p>
        <button type="button" className="k-link" style={{ justifySelf: 'start' }} onClick={() => go('inventory')}>See my bricks</button>
      </div>
      <div style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
        <h2 className="k-h3">About how many pieces? <span className="k-num">{shown ?? 'Any'}</span></h2>
        <Slider label="Target piece count" min={40} max={Math.max(800, Math.ceil((intent.targetPieces ?? 0) / 20) * 20)} step={20} value={shown ?? Math.min(800, result.pieces)} onChange={setTarget} onCommit={(n) => { if (target !== null) commitTarget(n); }} />
        <p className="k-sm k-mut">Used the next time you change the design.{intent.maxPieces ? ` Never more than ${intent.maxPieces}, as you asked.` : ''}</p>
        {intent.targetPieces !== undefined && <button type="button" className="k-link" style={{ justifySelf: 'start' }} onClick={() => onChange({ ...intent, targetPieces: undefined }, 'Piece target removed.')}>Let the designer decide</button>}
        <Field label="Spend no more than" style={{ marginTop: 6 }}>
          <input className="k-in" inputMode="decimal" placeholder="No limit" value={budget ?? (intent.budget !== undefined ? `$${intent.budget}` : '')} onChange={(e) => setBudget(e.target.value.replace(/[^\d.$]/g, ''))} onBlur={commitBudget} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitBudget(); } }} />
        </Field>
        {intent.budget !== undefined && (
          <Rail label="What the limit covers" value={intent.budgetScope ?? 'total'} options={[{ id: 'total', label: 'The whole build' }, { id: 'additional', label: 'New pieces only' }]} style={{ marginTop: 6 }}
            onChange={(s) => { if (s !== (intent.budgetScope ?? 'total')) onChange({ ...intent, budgetScope: s }, s === 'additional' ? 'Budget covers new pieces only.' : 'Budget covers the whole build.'); }} />
        )}
      </div>
      <div style={{ display: 'grid', gap: 2, alignContent: 'start' }}>
        <h2 className="k-h3" style={{ marginBottom: 6 }}>Finish</h2>
        <StudSwitch title="Small pieces" note="More detail, more pieces" checked={small} onChange={() => onChange({ ...intent, partSize: small ? 'mixed' : 'small' }, small ? 'Long bricks allowed (fewer, bigger pieces).' : 'Small parts only (bricks up to 4 studs long).')} />
        <StudSwitch title="Smooth tops" note="Covers the studs with flat tiles" checked={!!intent.smoothTops} onChange={() => onChange({ ...intent, smoothTops: !intent.smoothTops }, `Smooth tiled tops ${intent.smoothTops ? 'removed' : 'added'}.`)} />
        <StudSwitch title="Color swaps" note="May use a close color I own. Always listed." checked={intent.allowColorSubstitution} onChange={() => onChange({ ...intent, allowColorSubstitution: !intent.allowColorSubstitution }, `Colour substitutions ${intent.allowColorSubstitution ? 'disabled' : 'allowed'}.`)} />
        {swaps && <p className="k-note k-sm">Swapped: {swaps}.</p>}
      </div>
      <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
        <Field label="Where new pieces come from">
          <select className="k-in" value={pricing.supplier} onChange={(e) => dispatch({ type: 'setPricing', pricing: { ...pricing, supplier: e.target.value as keyof typeof SUPPLIERS } })}>
            {Object.entries(SUPPLIERS).map(([k, v]) => <option key={k} value={k}>{v.short}</option>)}
          </select>
        </Field>
        <p className="k-sm k-mut">{SUPPLIERS[pricing.supplier].note}</p>
      </div>
    </div>
  );
}
