import { useMemo, useState } from 'react';
import { COLOR_BY_ID, colorName } from '../../engine/catalog';
import { budgetPrice, type DesignResult } from '../../engine/generate';
import { designColors, paintable, recolor } from '../../engine/recolor';
import type { ColorId, DesignIntent, InventoryMode } from '../../engine/types';
import { MODES, have, toBuy } from '../../lib/facts';
import { go } from '../../lib/route';
import { money } from '../../lib/util';
import { Button, Field, Rail, StudSwitch } from '../../ui';

const MODE_NOTE: Record<InventoryMode, string> = { market: 'complete kit', owned: 'only my bricks', hybrid: 'my bricks + missing pieces' };
const ASKS: [string, string][] = [
  ['Smaller', 'Make it smaller, with clearly fewer pieces, and keep what makes it recognizable.'],
  ['Bigger', 'Make it bigger and use the room for more detail.'],
  ['More detail', 'Keep the size and add more detail with shaped and special pieces.'],
  ['Cheaper', 'Make it cheaper: remove hidden filler and repeated area first, and keep the parts that matter.'],
];
const col = { display: 'grid', gap: 12, alignContent: 'start' } as const;

function Swatch({ color, on, onClick, label }: { color: ColorId; on?: boolean; onClick: () => void; label: string }) {
  return <button type="button" className="k-swatch" aria-label={label} title={label} aria-pressed={on} onClick={onClick}><span style={{ background: COLOR_BY_ID[color].hex }} /></button>;
}

export default function Tweak({ result, intent, boxed, busy, onChange, onAsk }: { result: DesignResult; intent: DesignIntent; boxed: boolean; busy: boolean; onChange: (i: DesignIntent, label: string) => void; onAsk: (text: string) => void }) {
  const buy = toBuy(result), mine = have(result);
  const [from, setFrom] = useState<ColorId | null>(null);
  const [budget, setBudget] = useState<string | null>(null); // while typing
  const colors = useMemo(() => designColors(intent, result.placements, result.substitutions), [intent, result]);
  const all = useMemo(() => paintable(), []);
  const picked = from !== null && colors.includes(from) ? from : null;
  const few = intent.partSize === 'mixed';
  const price = budgetPrice(result), limit = intent.budget;
  const commitBudget = () => {
    if (budget === null) return;
    const n = Number(budget.replace(/[^\d.]/g, '')), v = n > 0 ? n : undefined;
    setBudget(null);
    if (v !== limit) onChange({ ...intent, budget: v, budgetScope: v ? intent.budgetScope : undefined }, v ? `Budget set to $${v}.` : 'Budget removed.');
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: '26px 48px', padding: '22px clamp(14px,3vw,40px) 26px' }}>
      <div style={col} data-testid="colors">
        <h2 className="k-h3">Colors</h2>
        <p className="k-sm">{picked === null ? 'Pick a color in your build to change it.' : `Change ${colorName(picked)} to:`}</p>
        <div className="k-swatches" role="group" aria-label="Colors in this build">{colors.map((c) => <Swatch key={c} color={c} on={picked === c} label={colorName(c)} onClick={() => setFrom(picked === c ? null : c)} />)}</div>
        {picked !== null && (
          <div className="k-swatches k-note" role="group" aria-label="New color" style={{ padding: 10 }}>{all.filter((c) => c !== picked).map((c) => (
            <Swatch key={c} color={c} label={`Change to ${colorName(c)}`} onClick={() => { setFrom(null); onChange(recolor(intent, picked, c), `Changed ${colorName(picked)} to ${colorName(c)}.`); }} />))}</div>
        )}
      </div>
      <div style={col}>
        <h2 className="k-h3">Size and detail</h2>
        <div className="k-row k-wrap" style={{ gap: 10 }}>{ASKS.map(([label, text]) => <Button key={label} size="s" disabled={busy} onClick={() => onAsk(text)}>{label}</Button>)}</div>
        <p className="k-sm k-mut">{busy ? 'Kitmi is busy with another build. You can use these after that.' : 'Kitmi redraws the build in a minute or two. You see before and after, and choose.'}</p>
        {intent.targetPieces !== undefined && <p className="k-sm">You asked for about {intent.targetPieces} pieces. <button type="button" className="k-link" style={{ padding: 0, minHeight: 0 }} onClick={() => onChange({ ...intent, targetPieces: undefined }, 'Piece target removed.')}>Forget that number</button></p>}
        {intent.maxPieces !== undefined && <p className="k-sm">Never more than {intent.maxPieces} pieces, as you asked.</p>}
      </div>
      <div style={{ ...col, gap: 2 }}>
        <h2 className="k-h3" style={{ marginBottom: 6 }}>Finish</h2>
        <StudSwitch title="Smooth tops" note="Flat tiles cover the studs" checked={!!intent.smoothTops} onChange={() => onChange({ ...intent, smoothTops: !intent.smoothTops }, `Smooth tiled tops ${intent.smoothTops ? 'removed' : 'added'}.`)} />
        <StudSwitch title="Fewer, longer bricks" note="Quicker to build, same shape" checked={few} onChange={() => onChange({ ...intent, partSize: few ? 'small' : 'mixed' }, few ? 'Small parts only (bricks up to 4 studs long).' : 'Long bricks allowed (fewer, bigger pieces).')} />
      </div>
      <div style={col}>
        <Field label="Budget">
          <input className="k-in" inputMode="decimal" placeholder="No limit" value={budget ?? (limit !== undefined ? `$${limit}` : '')} onChange={(e) => setBudget(e.target.value.replace(/[^\d.$]/g, ''))} onBlur={commitBudget} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitBudget(); } }} />
        </Field>
        {limit !== undefined && <p role="status" className={`k-note k-sm ${price > limit ? 'warn' : 'good'}`}>{price > limit ? `${money(price)} now, ${money(price - limit)} over. “Cheaper” asks Kitmi to trim it.` : `${money(price)} now, within your budget.`}</p>}
        {limit !== undefined && intent.mode === 'hybrid' && (
          <Rail label="What the budget covers" value={intent.budgetScope ?? 'total'} options={[{ id: 'total', label: 'The whole build' }, { id: 'additional', label: 'New pieces only' }]}
            onChange={(s) => { if (s !== (intent.budgetScope ?? 'total')) onChange({ ...intent, budgetScope: s }, s === 'additional' ? 'Budget covers new pieces only.' : 'Budget covers the whole build.'); }} />
        )}
      </div>
      <div style={col}>
        <h2 className="k-h3">{boxed || intent.mode !== 'market' ? 'Whose bricks?' : 'Have bricks already?'}</h2>
        {boxed || intent.mode !== 'market' ? (
          <>
            <Rail label="Whose bricks" value={intent.mode} options={MODES} onChange={(m) => { if (m !== intent.mode) onChange({ ...intent, mode: m }, `Mode changed to ${MODE_NOTE[m]}.`); }} />
            <p className="k-sm">{intent.mode === 'market' ? 'Every piece is new. Your own bricks stay in the box.' : intent.mode === 'hybrid' ? `Uses your bricks first. ${buy ? `You would buy ${buy}.` : 'You have every piece.'}` : buy ? `You have ${mine} of ${result.pieces}. Ask for a smaller one, or switch to Mine + new.` : 'You have every piece.'}</p>
            {intent.mode === 'owned' && <StudSwitch title="Use a close color I own" note="When the exact one runs out. Swaps are listed under Pieces." checked={intent.allowColorSubstitution} onChange={() => onChange({ ...intent, allowColorSubstitution: !intent.allowColorSubstitution }, `Colour substitutions ${intent.allowColorSubstitution ? 'disabled' : 'allowed'}.`)} />}
            <button type="button" className="k-link" style={{ justifySelf: 'start' }} onClick={() => go('inventory')}>See my bricks</button>
          </>
        ) : <><p className="k-sm">Tell Kitmi what you own and it uses those first. You only buy the rest.</p><button type="button" className="k-link" style={{ justifySelf: 'start' }} onClick={() => go('inventory')}>Add my bricks</button></>}
      </div>
    </div>
  );
}
