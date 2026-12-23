import { useState } from 'react';
import { colorName, partName } from '../../engine/catalog';
import type { DesignResult } from '../../engine/generate';
import { exportBrickLinkXml, exportCsv } from '../../engine/inventory';
import { have, toBuy } from '../../lib/facts';
import { download, money } from '../../lib/util';
import { Button, Piece, Tray } from '../../ui';

/** Enough decimals that Each times Need gives the total beside it. */
const each = (n: number) => `$${n.toFixed(4).replace(/0{1,2}$/, '')}`;

export default function Pieces({ result, name, onPick, picked }: { result: DesignResult; name: string; picked: string | null; onPick: (part: string, color: number) => void }) {
  const [q, setQ] = useState('');
  const [table, setTable] = useState(false);
  const [buyOnly, setBuyOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const mine = have(result), buy = toBuy(result), usesMine = result.intent.mode !== 'market';
  const lines = result.bom.filter((l) => (!buyOnly || l.missing > 0) && (!q.trim() || `${partName(l.part)} ${l.part} ${colorName(l.color)}`.toLowerCase().includes(q.trim().toLowerCase())));
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'kitmi';
  const all = result.bom.map((l) => ({ part: l.part, color: l.color, qty: l.qty }));
  const missing = result.bom.filter((l) => l.missing).map((l) => ({ part: l.part, color: l.color, qty: l.missing }));
  const swaps = result.substitutions.map((s) => `${colorName(s.from)} became ${colorName(s.to)} (${s.count})`).join('; ');
  const owned = (l: { qty: number; owned: number; color: number }) => (l.owned >= l.qty ? 'You have it' : l.owned ? `You have ${l.owned}` : colorName(l.color));
  return (
    <div style={{ padding: '18px clamp(14px,3vw,40px) 26px' }}>
      <div className="k-row k-wrap" style={{ marginBottom: 14, gap: '10px 20px' }}>
        <h2 className="k-h3 k-grow" style={{ minWidth: 240 }}>{usesMine && mine ? `You have ${mine} of the ${result.pieces} pieces. ${buy ? `${buy} to buy.` : 'Nothing to buy.'}` : `All ${result.pieces} pieces`}</h2>
        <Tray style={{ width: 220 }}><label className="k-sr" htmlFor="pq">Search pieces</label><input id="pq" className="k-in" style={{ minHeight: 44, padding: '8px 14px' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pieces" /></Tray>
        <button type="button" className="k-link" onClick={() => setTable(!table)}>{table ? 'Show as trays' : 'Show part numbers'}</button>
        <button type="button" className="k-link" onClick={() => setBuyOnly(!buyOnly)}>{buyOnly ? 'Show all pieces' : 'Only what I need to buy'}</button>
        <button type="button" className="k-link" aria-expanded={saving} onClick={() => setSaving(!saving)}>Save the list</button>
      </div>
      {saving && (
        <div className="k-note k-row k-wrap" style={{ marginBottom: 14 }}>
          <Button size="s" onClick={() => download(`${slug}-parts.csv`, exportCsv(all), 'text/csv')}>All pieces, CSV</Button>
          <Button size="s" disabled={!missing.length} onClick={() => download(`${slug}-missing.csv`, exportCsv(missing), 'text/csv')}>Missing pieces, CSV</Button>
          <Button size="s" disabled={!missing.length} onClick={() => download(`${slug}-wanted-list.xml`, exportBrickLinkXml(missing), 'application/xml')}>BrickLink wanted list</Button>
          <span className="k-sm k-grow" style={{ minWidth: 220 }}>Upload the wanted list to BrickLink to buy the pieces yourself. Check that each color is available before you order.</span>
        </div>
      )}
      {swaps && <p className="k-note k-sm" style={{ marginBottom: 14 }}>Closest real color used: {swaps}.</p>}
      {!lines.length ? <p className="k-note">{q.trim() ? `No piece here matches “${q.trim()}”.` : 'Nothing to buy. You have every piece.'}</p>
        : table ? (
          <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Pieces with part numbers">
            <table className="k-table">
              <thead><tr><th>Piece</th><th>Color</th><th>Part no.</th><th className="r">Need</th><th className="r">Have</th><th className="r">Buy</th><th className="r">Each</th><th className="r">Total</th></tr></thead>
              <tbody>{lines.map((l) => (
                <tr key={`${l.part}|${l.color}`}>
                  <td><span className="k-row"><span style={{ margin: '-6px 0', display: 'flex' }}><Piece part={l.part} color={l.color} /></span>{partName(l.part)}</span></td><td>{colorName(l.color)}</td><td>{l.part}</td>
                  <td className="r">{l.qty}</td><td className="r">{l.owned}</td><td className="r">{l.missing}</td><td className="r">{each(l.unitPrice)}</td><td className="r">{money(buyOnly ? l.missingSubtotal : l.subtotal)}</td>
                </tr>))}</tbody>
              <tfoot><tr><td colSpan={3}><b>Listed here</b></td><td className="r"><b>{lines.reduce((a, l) => a + l.qty, 0)}</b></td><td className="r"><b>{lines.reduce((a, l) => a + l.owned, 0)}</b></td><td className="r"><b>{lines.reduce((a, l) => a + l.missing, 0)}</b></td><td /><td className="r"><b>{money(lines.reduce((a, l) => a + (buyOnly ? l.missingSubtotal : l.subtotal), 0))}</b></td></tr></tfoot>
            </table>
            <p className="k-sm k-mut" style={{ marginTop: 10 }}>Part numbers are the standard ones. Prices are sample estimates you can change, not live quotes.</p>
          </div>
        ) : (
          <div className="k-cells">{lines.map((l) => (
            <button type="button" key={`${l.part}|${l.color}`} className="k-cell" aria-pressed={picked === `${l.part}|${l.color}`} title={`${partName(l.part)}, ${colorName(l.color)}, part ${l.part}`} onClick={() => onPick(l.part, l.color)}>
              <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}><Piece part={l.part} color={l.color} /><b className="k-num" style={{ fontSize: 22 }}>{buyOnly ? l.missing : l.qty}×</b></span>
              <span>{partName(l.part)}</span><span className="k-mut">{owned(l)}{l.owned > 0 && <span className="k-sr">, {colorName(l.color)}</span>}</span>
            </button>))}</div>
        )}
    </div>
  );
}
