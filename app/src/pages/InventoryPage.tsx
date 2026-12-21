import { useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { COLORS, PARTS, colorName, partName } from '../engine/catalog';
import { colorHex } from '../engine/pricing';
import { SAMPLE_SETS, SAMPLE_SET_BY_NUM, effectiveStock, exportCsv, importBrickLinkXml, importCsv, mergeLines, stockLines, totalPieces } from '../engine/inventory';
import type { Inventory, InventoryLine } from '../engine/types';
import { download } from '../lib/util';
import { MiniBrick } from '../components/StudioPanels';

export default function InventoryPage() {
  const { state, dispatch } = useStore();
  const inv = state.inventory;
  const set = (next: Inventory) => dispatch({ type: 'setInventory', inventory: next });
  const stock = useMemo(() => effectiveStock(inv), [inv]);
  const lines = useMemo(() => stockLines(stock), [stock]);
  const [setNum, setSetNum] = useState('');
  const [setMsg, setSetMsg] = useState<string | null>(null);
  const [part, setPart] = useState('3001');
  const [color, setColor] = useState(4);
  const [qty, setQty] = useState(1);
  const [q, setQ] = useState('');
  const [colorFilter, setColorFilter] = useState<number | 'all'>('all');
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const addSet = (num: string) => {
    const s = SAMPLE_SET_BY_NUM[num.trim().toUpperCase()];
    if (!s) {
      setSetMsg(`“${num}” isn’t in the offline catalog. This prototype ships only illustrative sample collections — it does not include official set inventories. To add a real set, export its inventory as CSV from Rebrickable (or a BrickLink XML) and import it below; set copies are then tracked as loose parts.`);
      return;
    }
    const existing = inv.sets.find((x) => x.setNum === s.setNum);
    set({ ...inv, sets: existing ? inv.sets.map((x) => (x.setNum === s.setNum ? { ...x, copies: x.copies + 1 } : x)) : [...inv.sets, { ...s, copies: 1 }] });
    setSetMsg(`Added ${s.name}.`);
    setSetNum('');
  };
  const addLoose = () => { if (qty > 0) set({ ...inv, loose: mergeLines([...inv.loose, { part, color, qty }]) }); };
  const adjust = (l: InventoryLine, delta: number) => set({ ...inv, adjustments: mergeLines([...inv.adjustments, { part: l.part, color: l.color, qty: delta }]).filter((a) => a.qty !== 0) });
  const runImport = (text: string, name = 'pasted text') => {
    const isXml = /<ITEM>/i.test(text);
    const r = isXml ? importBrickLinkXml(text) : importCsv(text);
    if (!r.lines.length) { setImportMsg(`No valid lines found in ${name}. ${r.skipped.length} line(s) skipped.`); return; }
    set({ ...inv, loose: mergeLines([...inv.loose, ...r.lines]) });
    const unknown = r.lines.filter((l) => !PARTS.some((p) => p.id === l.part)).length;
    setImportMsg(`Imported ${r.lines.reduce((a, l) => a + l.qty, 0)} pieces in ${r.lines.length} lots from ${name}${r.skipped.length ? `; skipped ${r.skipped.length} invalid line(s)` : ''}.${unknown ? ` ${unknown} lot(s) use parts the generator doesn’t design with yet (kept in your inventory).` : ''}`);
    setImportText('');
  };
  const shown = lines.filter((l) => (colorFilter === 'all' || l.color === colorFilter) && (!q || `${partName(l.part)} ${l.part} ${colorName(l.color)}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <main className="page">
      <div className="page-head">
        <div className="grow"><h1>My bricks</h1><p className="muted" style={{ margin: '4px 0 0' }}>Your inventory powers “only my bricks” and “my bricks + missing” designs. Previewing a design never changes this inventory.</p></div>
        <div className="price-big">{totalPieces(stock)} <span className="muted" style={{ fontSize: 15 }}>pieces · {lines.length} lots</span></div>
      </div>

      <div className="grid2">
        <section className="card panel">
          <h2>Sets & collections</h2>
          <form className="row" onSubmit={(e) => { e.preventDefault(); addSet(setNum); }}>
            <input className="input" placeholder="Set number (e.g. SAMPLE-STARTER)" value={setNum} onChange={(e) => setSetNum(e.target.value)} aria-label="Set number" />
            <button className="btn" type="submit">Add set</button>
          </form>
          {setMsg && <div className="callout info small">{setMsg}</div>}
          <div className="subhead">Demo collections (illustrative sample data — not official sets)</div>
          <div className="row wrap">{SAMPLE_SETS.map((s) => <button key={s.setNum} className="chip" onClick={() => addSet(s.setNum)}>+ {s.name} · {s.lines.reduce((a, l) => a + l.qty, 0)} pcs</button>)}</div>
          {inv.sets.length > 0 && (
            <table className="data">
              <thead><tr><th>Set</th><th className="num">Pieces</th><th className="num">Copies</th><th /></tr></thead>
              <tbody>{inv.sets.map((s) => (
                <tr key={s.setNum}>
                  <td>{s.name}<div className="tiny muted">{s.setNum} · {s.verified ? 'verified inventory' : 'sample data'}</div></td>
                  <td className="num">{s.lines.reduce((a, l) => a + l.qty, 0) * s.copies}</td>
                  <td className="num"><div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button className="btn btn-sm" onClick={() => set({ ...inv, sets: inv.sets.map((x) => (x.setNum === s.setNum ? { ...x, copies: Math.max(1, x.copies - 1) } : x)) })} aria-label="Fewer copies">−</button>
                    <span className="mono">{s.copies}</span>
                    <button className="btn btn-sm" onClick={() => set({ ...inv, sets: inv.sets.map((x) => (x.setNum === s.setNum ? { ...x, copies: x.copies + 1 } : x)) })} aria-label="More copies">+</button></div></td>
                  <td><button className="btn btn-sm btn-ghost" onClick={() => set({ ...inv, sets: inv.sets.filter((x) => x.setNum !== s.setNum) })}>Remove</button></td>
                </tr>))}</tbody>
            </table>
          )}
        </section>

        <section className="card panel">
          <h2>Add individual pieces</h2>
          <div className="row wrap">
            <label className="field grow">Part<select className="select" value={part} onChange={(e) => setPart(e.target.value)}>{PARTS.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.id})</option>)}</select></label>
            <label className="field grow">Colour<select className="select" value={color} onChange={(e) => setColor(Number(e.target.value))}>{COLORS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="field" style={{ width: 80 }}>Qty<input className="input" type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))} /></label>
          </div>
          <div className="row"><MiniBrick part={part} color={color} /><span className="small muted grow">{partName(part)} in {colorName(color)}</span><button className="btn btn-primary" onClick={addLoose}>Add pieces</button></div>
          <h2 style={{ marginTop: 8 }}>Import / export</h2>
          <div className="small muted">CSV with columns Part, Color, Quantity (Rebrickable export format; colours as LDraw/Rebrickable IDs or names) or a BrickLink XML inventory/wanted list.</div>
          <textarea className="input mono" rows={4} placeholder={'Part,Color,Quantity\n3001,4,10\n3003,Blue,6'} value={importText} onChange={(e) => setImportText(e.target.value)} aria-label="Paste CSV or XML" />
          <div className="row wrap">
            <button className="btn" onClick={() => runImport(importText)} disabled={!importText.trim()}>Import pasted</button>
            <button className="btn" onClick={() => fileRef.current?.click()}>Import file…</button>
            <input ref={fileRef} type="file" accept=".csv,.xml,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) runImport(await f.text(), f.name); e.target.value = ''; }} />
            <button className="btn" onClick={() => download('my-bricks.csv', exportCsv(lines), 'text/csv')} disabled={!lines.length}>Export CSV</button>
            <button className="btn btn-ghost" onClick={() => { if (confirmClear()) set({ sets: [], loose: [], adjustments: [] }); }}>Clear inventory</button>
          </div>
          {importMsg && <div className="callout info small">{importMsg}</div>}
        </section>
      </div>

      <section className="card panel">
        <div className="row wrap">
          <h2 className="grow">Effective inventory</h2>
          <input className="input" style={{ maxWidth: 220 }} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search inventory" />
          <select className="select" style={{ maxWidth: 200 }} value={colorFilter} onChange={(e) => setColorFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))} aria-label="Filter by colour">
            <option value="all">All colours</option>{COLORS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="small muted">= sets × copies + loose pieces + adjustments. Use −1 to record lost or damaged pieces.</div>
        {shown.length ? (
          <div className="scroll-table">
            <table className="data">
              <thead><tr><th>Part</th><th>Colour</th><th className="num">ID</th><th className="num">Available</th><th className="num">Adjust</th></tr></thead>
              <tbody>{shown.map((l) => (
                <tr key={`${l.part}|${l.color}`}>
                  <td><div className="row" style={{ gap: 6 }}><MiniBrick part={l.part} color={l.color} />{partName(l.part)}</div></td>
                  <td><span className="row" style={{ gap: 6 }}><span className="swatch" style={{ background: colorHex(l.color) }} />{colorName(l.color)}</span></td>
                  <td className="num mono">{l.part}</td><td className="num">{l.qty}</td>
                  <td className="num"><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn btn-sm" onClick={() => adjust(l, -1)} aria-label="Mark one lost">−1</button><button className="btn btn-sm" onClick={() => adjust(l, 1)} aria-label="Add one">+1</button></div></td>
                </tr>))}</tbody>
            </table>
          </div>
        ) : <div className="muted small">No pieces yet — add a demo collection, a set, or individual pieces above.</div>}
      </section>
    </main>
  );
}

function confirmClear() { return window.confirm('Remove all sets, pieces and adjustments from your inventory?'); }
