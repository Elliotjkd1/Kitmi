import { go } from '../lib/route';
import { useNarrow } from '../lib/useMedia';
import { Button, Piece } from '../ui';

const PIECES: [string, number][] = [['3001', 14], ['3003', 4], ['3039', 4], ['3004', 2], ['3001', 1], ['3005', 14], ['3040', 4]];

/** The one question for a first visit. Linked from Home, never forced. */
export default function HelloPage() {
  const narrow = useNarrow();
  return (
    <main style={{ minHeight: 'calc(100vh - 76px)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, padding: '30px 20px 60px', display: 'grid', placeItems: 'center', textAlign: 'center' }}><div><h1 className="k-d1">Got bricks at home?</h1><p style={{ fontSize: 20, margin: '18px auto 0', maxWidth: 520 }}>Tell Kitmi what is in the box and your builds can use those first.</p></div></div>
      <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', marginBottom: -26, position: 'relative', overflow: 'hidden' }}>{PIECES.slice(0, narrow ? 3 : 7).map(([p, c]) => <Piece key={`${p}|${c}`} part={p} color={c} size={112} />)}</div>
      <div style={{ background: 'var(--peri-300)', borderTop: '9px solid var(--peri-400)', padding: '40px 20px 56px', display: 'grid', justifyItems: 'center', gap: 14 }}>
        <div className="k-row k-wrap" style={{ justifyContent: 'center', gap: 16 }}><Button tone="go" size="lg" onClick={() => go('inventory?add')}>Yes, add my bricks</Button><Button size="lg" onClick={() => go('')}>No, start with an idea</Button></div>
        <p style={{ textAlign: 'center' }}>You can add bricks later. It is always under My bricks.</p>
      </div>
    </main>
  );
}
