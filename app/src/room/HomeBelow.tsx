import { useEffect, useMemo, useState } from 'react';
import { generateDesign, type DesignResult } from '../engine/generate';
import { SAMPLE_SETS, effectiveStock, totalPieces } from '../engine/inventory';
import type { Inventory, InventoryMode } from '../engine/types';
import { IDEAS, IDEAS_DESIGNER, ideaIntent, type Idea } from '../lib/ideas';
import { money } from '../lib/util';
import { useStore } from '../state/store';
import { Button, Rail } from '../ui';

const section = { padding: '84px clamp(16px,4vw,64px) 0', maxWidth: 1440, margin: '0 auto' };
const TUB: Inventory = { sets: [{ ...SAMPLE_SETS[0], copies: 1 }], loose: [], adjustments: [] };
export const MODES: { id: InventoryMode; label: string }[] = [{ id: 'market', label: 'All new' }, { id: 'hybrid', label: 'Mine + new' }, { id: 'owned', label: 'Only mine' }];

/** The fox truck built three ways by the engine: all new, with the sample tub, and from the tub alone. */
function ThreeWays() {
  const { state: { pricing } } = useStore();
  const [mode, setMode] = useState<InventoryMode>('hybrid');
  const [built, setBuilt] = useState<Record<InventoryMode, DesignResult> | null>(null);
  useEffect(() => {
    // after the page is up: this is three engine runs
    const t = setTimeout(() => {
      const run = (m: InventoryMode) => generateDesign({ ...ideaIntent(IDEAS[0]), mode: m }, TUB, pricing);
      setBuilt({ market: run('market'), hybrid: run('hybrid'), owned: run('owned') });
    }, 400);
    return () => clearTimeout(t);
  }, [pricing]);
  const tub = useMemo(() => totalPieces(effectiveStock(TUB)), []);
  const r = built?.[mode];
  const buy = r ? (mode === 'market' ? r.pieces : r.quotes.missing.pieces) : 0;
  const all = r?.pieces ?? IDEAS[0].pieces, mine = r ? all - buy : 0;
  const text = !r ? 'Counting the pieces.'
    : mode === 'market' ? `All ${all} pieces, sorted and boxed.`
    : mode === 'hybrid' ? `With a ${tub}-piece sample tub, you already have ${mine}. Buy the other ${buy}.`
    : buy ? `Your ${mine} matching pieces are not enough for this one. Ask for a smaller truck, or buy the missing ${buy}.` : 'You have every piece.';
  const price = !r ? '' : mode === 'owned' ? '$0' : money(mode === 'market' ? r.quotes.kit.price : r.quotes.missing.price);
  const key = (bg: string, ring?: boolean) => <span aria-hidden="true" style={{ display: 'inline-block', width: 14, height: 14, borderRadius: '50%', background: bg, boxShadow: ring ? 'inset 0 0 0 2px var(--butter-400)' : undefined, verticalAlign: -2 }} />;
  return (
    <section style={{ ...section, paddingTop: 110, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,380px),1fr))', gap: '40px 72px', alignItems: 'center' }}>
      <div>
        <h2 className="k-d2">Start with the bricks you have</h2>
        <p style={{ margin: '14px 0 22px', fontSize: 19, maxWidth: 480 }}>Here is the fox’s ice cream truck, three ways. Pieces you already own are always free.</p>
        <Rail label="Whose bricks" value={mode} options={MODES} onChange={setMode} style={{ maxWidth: 520 }} />
        <p aria-live="polite" style={{ marginTop: 18, fontSize: 19, minHeight: 58, maxWidth: 480 }}>{text}</p>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 28 }}>
        <div style={{ flex: 1 }}>
          <div className="k-dots" role="img" aria-label={text}>
            {Array.from({ length: all }, (_, i) => <span key={i} style={{ background: i < mine ? 'var(--peri-500)' : mode === 'owned' ? 'var(--peri-100)' : 'var(--butter-300)', transitionDelay: `${i * 2}ms` }} />)}
          </div>
          <p className="k-sm" style={{ marginTop: 14 }}>{key('var(--peri-500)')} yours &nbsp; {key('var(--butter-300)', true)} to buy. One dot is one piece.</p>
        </div>
        <p className="k-num" style={{ fontSize: 'clamp(38px,4.6vw,64px)', lineHeight: 1 }}>{price}</p>
      </div>
    </section>
  );
}

export default function HomeBelow({ onPick, onTop }: { onPick: (i: Idea) => void; onTop: () => void }) {
  return (
    <>
      <div className="k-lip" />
      <section style={section}>
        <h2 className="k-d2">Pick one and change everything</h2>
        <p style={{ marginTop: 12, fontSize: 19, maxWidth: 560 }}>Six ideas Kitmi already designed. Tap one to put it on the bench.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,380px),1fr))', gap: '44px 0', marginTop: 30 }}>
          {IDEAS.slice(1, 7).map((g) => (
            <div key={g.id} style={{ display: 'flex', flexDirection: 'column' }}>
              <button type="button" className="k-stand" onClick={() => onPick(g)} aria-label={`Use this idea: ${g.prompt}`} style={{ padding: '0 18px', height: 270 }}><img src={g.picture} alt="" loading="lazy" style={{ height: 270 }} /></button>
              <div className="k-plank" />
              <p style={{ padding: '12px 18px 0', font: '700 19px/1.25 var(--display)' }}>{g.prompt}</p>
              <p className="k-sm k-mut" style={{ padding: '2px 18px 0' }}>{g.pieces} pieces, designed by {IDEAS_DESIGNER}</p>
            </div>
          ))}
        </div>
      </section>
      <ThreeWays />
      <footer style={{ marginTop: 120, background: 'var(--peri-300)', borderTop: '9px solid var(--peri-400)', padding: '64px clamp(16px,4vw,64px) 72px' }}>
        <div style={{ maxWidth: 1312, margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '28px 80px', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div><h2 className="k-d2">Got an idea?</h2><div style={{ marginTop: 20 }}><Button tone="go" size="lg" onClick={onTop}>Put it on the bench</Button></div></div>
          <p className="k-sm" style={{ maxWidth: 640 }}>Kitmi is an independent prototype. LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize or endorse it. Prices are estimates and ordering is simulated: nothing is charged or sent. Designs are checked by software and have not been built by hand yet. Small parts, not for children under 3.</p>
        </div>
      </footer>
    </>
  );
}
