import { useMemo, useRef, useState } from 'react';
import { COLORS, COLOR_BY_ID, PARTS, PART_BY_ID, colorName, partName } from '../engine/catalog';
import { SAMPLE_SETS, SAMPLE_SET_BY_NUM, effectiveStock, emptyInventory, exportCsv, importBrickLinkXml, importCsv, mergeLines, stockLines, totalPieces } from '../engine/inventory';
import type { Inventory, InventoryLine } from '../engine/types';
import { download } from '../lib/util';
import { useStore } from '../state/store';
import { Button, Confirm, Field, Piece, Rail, Tray } from '../ui';

type Tab = 'set' | 'one' | 'list';
const TABS: { id: Tab; label: string }[] = [{ id: 'set', label: 'A set' }, { id: 'one', label: 'Loose pieces' }, { id: 'list', label: 'Paste a list' }];
const count = (ls: InventoryLine[]) => ls.reduce((a, l) => a + l.qty, 0);

export default function BricksPage() {
  const { state: { inventory: inv }, dispatch } = useStore();
  const set = (next: Inventory) => dispatch({ type: 'setInventory', inventory: next });
  const stock = useMemo(() => effectiveStock(inv), [inv]);
  const total = totalPieces(stock);
  const [adding, setAdding] = useState(() => window.location.hash.endsWith('?add')); // from "Yes, add my bricks"
  const [clearing, setClearing] = useState(false);
  const [q, setQ] = useState('');

  // biggest first, but counting one piece up or down must not move the tray you are tapping
  const rank = useMemo(() => new Map(stockLines(effectiveStock({ sets: inv.sets, loose: inv.loose, adjustments: [] })).map((l) => [`${l.part}|${l.color}`, l.qty])), [inv.sets, inv.loose]);
  const by = (l: InventoryLine) => rank.get(`${l.part}|${l.color}`) ?? 0;
  const colors = new Map<number, InventoryLine[]>();
  for (const l of stockLines(stock)) if (!q.trim() || `${partName(l.part)} ${l.part} ${colorName(l.color)}`.toLowerCase().includes(q.trim().toLowerCase())) colors.set(l.color, [...(colors.get(l.color) ?? []), l]);
  const rows = [...colors].map(([color, ls]) => ({ color, lines: ls.sort((a, b) => by(b) - by(a)), size: ls.reduce((a, l) => a + by(l), 0) })).sort((a, b) => b.size - a.size);

  const adjust = (l: InventoryLine, by1: number) => set({ ...inv, adjustments: mergeLines([...inv.adjustments, { part: l.part, color: l.color, qty: by1 }]).filter((a) => a.qty !== 0) });
  const copies = (num: string, by1: number) => set({ ...inv, sets: inv.sets.map((x) => (x.setNum === num ? { ...x, copies: Math.max(1, x.copies + by1) } : x)) });
  return (
    <main className="k-page">
      <div className="k-row k-wrap" style={{ alignItems: 'flex-end', gap: '14px 28px' }}>
        <div className="k-grow" style={{ minWidth: 260 }}><h1 className="k-d2">My bricks</h1><p data-testid="brick-count" style={{ marginTop: 8, fontSize: 19 }}>{total ? `${total} pieces, sorted by color` : 'Your box is empty'}</p></div>
        <Button tone="go" size="lg" aria-expanded={adding} onClick={() => setAdding(!adding)}>Add bricks</Button>
      </div>
      {adding && <Adder inv={inv} set={set} />}
      {!total && !adding && (
        <div style={{ display: 'grid', justifyItems: 'center', textAlign: 'center', padding: '70px 0 20px' }}>
          <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,64px))', gap: 4, maxWidth: '100%' }}>{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ width: 64, maxWidth: '100%', height: 64, borderRadius: 3, background: 'var(--peri-50)', boxShadow: 'inset 0 3px 0 rgba(43,36,86,.12)' }} />)}</div>
          <h2 className="k-h" style={{ marginTop: 28 }}>Nothing in the box yet</h2>
          <p style={{ marginTop: 8, maxWidth: 420 }}>Add a set, a handful of loose pieces, or a list you already keep.</p>
        </div>
      )}
      {(total > 0 || inv.sets.length > 0) && (
        <>
          <div className="k-row k-wrap" style={{ marginTop: 26, gap: '12px 24px' }}>
            <Tray style={{ flex: '1 1 260px', maxWidth: 420 }}><label className="k-sr" htmlFor="bq">Search my bricks</label><input id="bq" className="k-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, like “2 x 4” or “red”" /></Tray>
            {inv.sets.map((s) => (
              <span key={s.setNum} className="k-row k-wrap k-sm" style={{ gap: 8 }}><span><b>{s.name}</b> ×{s.copies}</span>
                <Button size="s" icon face={{ width: 44 }} aria-label={`One copy fewer of ${s.name}`} disabled={s.copies <= 1} onClick={() => copies(s.setNum, -1)}>−</Button>
                <Button size="s" icon face={{ width: 44 }} aria-label={`One more copy of ${s.name}`} onClick={() => copies(s.setNum, 1)}>+</Button>
                <button type="button" className="k-link" aria-label={`Remove ${s.name}`} onClick={() => set({ ...inv, sets: inv.sets.filter((x) => x.setNum !== s.setNum) })}>Remove</button>
              </span>))}
          </div>
          {!rows.length && <p className="k-note" style={{ marginTop: 26 }}>Nothing in your box matches “{q.trim()}”.</p>}
          {rows.map((r) => (
            <section key={r.color} style={{ marginTop: 26 }}>
              <h2 className="k-row k-h3" style={{ marginBottom: 8 }}><span aria-hidden="true" style={{ width: 26, height: 16, borderRadius: 3, background: COLOR_BY_ID[r.color]?.hex ?? '#999', boxShadow: 'inset 0 0 0 1.5px rgba(43,36,86,.25)' }} />{colorName(r.color)} <span className="k-mut" style={{ fontWeight: 600 }}>{count(r.lines)}</span></h2>
              <div className="k-cells" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(148px,1fr))' }}>{r.lines.map((l) => (
                <div key={l.part} className="k-cell" style={{ cursor: 'default' }} title={`Part ${l.part}`}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}><Piece part={l.part} color={l.color} /><b className="k-num" style={{ fontSize: 24 }}>{l.qty}</b></span>
                  <span>{partName(l.part)}</span>
                  <span style={{ display: 'flex', gap: 4, marginTop: 4 }}>{([['−', -1, 'One fewer'], ['+', 1, 'One more']] as const).map(([sign, n, say]) => <button type="button" key={sign} className="k-slot" style={{ flex: 1, minHeight: 44 }} aria-label={`${say} ${partName(l.part)}, ${colorName(l.color)}`} onClick={() => adjust(l, n)}>{sign}</button>)}</span>
                </div>))}</div>
            </section>))}
          <div className="k-row k-wrap" style={{ marginTop: 36, gap: '8px 24px' }}>
            <button type="button" className="k-link" onClick={() => download('my-bricks.csv', exportCsv(stockLines(stock)), 'text/csv')}>Save my list as CSV</button>
            <button type="button" className="k-link" style={{ color: 'var(--bad)' }} onClick={() => setClearing(true)}>Empty the box</button>
          </div>
        </>
      )}
      {clearing && <Confirm title="Empty the whole box?" text={`This removes ${total} pieces from My bricks. Your designs stay on the shelf.`} action="Empty it" onNo={() => setClearing(false)} onYes={() => { set(emptyInventory()); setClearing(false); }} />}
    </main>
  );
}

/** Three ways in: a set, loose pieces, or a list. */
function Adder({ inv, set }: { inv: Inventory; set: (i: Inventory) => void }) {
  const [tab, setTab] = useState<Tab>('set');
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [num, setNum] = useState('');
  const [unknown, setUnknown] = useState(false);
  const [part, setPart] = useState('3001');
  const [color, setColor] = useState(4);
  const [qty, setQty] = useState('4');
  const [paste, setPaste] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const addSet = (n: string) => {
    const s = SAMPLE_SET_BY_NUM[n.trim().toUpperCase()];
    if (!s) { setUnknown(true); setMsg(null); return; }
    set({ ...inv, sets: inv.sets.some((x) => x.setNum === s.setNum) ? inv.sets.map((x) => (x.setNum === s.setNum ? { ...x, copies: x.copies + 1 } : x)) : [...inv.sets, { ...s, copies: 1 }] });
    setMsg({ text: `In the box: ${s.name}.`, ok: true }); setNum(''); setUnknown(false);
  };
  const addLoose = () => {
    const n = Math.max(1, Math.floor(Number(qty) || 1));
    set({ ...inv, loose: mergeLines([...inv.loose, { part, color, qty: n }]) });
    setMsg({ text: `${n} × ${partName(part)} in ${colorName(color).toLowerCase()} added.`, ok: true });
  };
  const bringIn = (text: string, from: string) => {
    const r = /<ITEM>/i.test(text) ? importBrickLinkXml(text) : importCsv(text);
    if (!r.lines.length) { setMsg({ text: `No pieces found in ${from}. Check it has Part, Color and Quantity columns.`, ok: false }); return; }
    set({ ...inv, loose: mergeLines([...inv.loose, ...r.lines]) });
    const odd = r.lines.filter((l) => !PART_BY_ID[l.part]).length, bad = r.skipped.length;
    setMsg({ text: `${count(r.lines)} pieces brought in from ${from}.${bad ? ` ${bad} line${bad === 1 ? '' : 's'} could not be read.` : ''}${odd ? ` ${odd} kind${odd === 1 ? '' : 's'} of piece Kitmi does not design with yet; ${odd === 1 ? 'it stays' : 'they stay'} in your box.` : ''}`, ok: true });
    setPaste('');
  };
  return (
    <section aria-label="Add bricks" style={{ marginTop: 22, background: 'var(--peri-100)', borderRadius: 10, padding: 22 }}>
      <Rail label="How to add them" value={tab} options={TABS} onChange={(t) => { setTab(t); setMsg(null); }} style={{ maxWidth: 520, background: 'var(--peri-200)' }} />
      {tab === 'set' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: '20px 36px', marginTop: 20 }}>
          <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>{SAMPLE_SETS.map((s) => (
            <button type="button" key={s.setNum} className="k-opt" style={{ gridTemplateColumns: '1fr auto' }} onClick={() => addSet(s.setNum)}><span><b className="k-h3">{s.name}</b><br /><span className="k-sm k-mut">{count(s.lines)} pieces, demo collection</span></span><b className="k-num" aria-hidden="true" style={{ fontSize: 26 }}>+</b></button>))}</div>
          <form style={{ display: 'grid', gap: 12, alignContent: 'start' }} onSubmit={(e) => { e.preventDefault(); if (num.trim()) addSet(num); }}>
            <Field label="Set number" error={unknown && 'Kitmi does not have that set yet. Export its parts from Rebrickable as a CSV, then bring it in under Paste a list.'}><input className="k-in" value={num} placeholder="SAMPLE-STARTER" onChange={(e) => { setNum(e.target.value); setUnknown(false); }} /></Field>
            <span><Button tone="dark" type="submit">Find it</Button></span>
          </form>
        </div>
      ) : tab === 'one' ? (
        <form className="k-row k-wrap" style={{ alignItems: 'flex-end', marginTop: 20, gap: 16 }} onSubmit={(e) => { e.preventDefault(); addLoose(); }}>
          <Piece part={part} color={color} />
          <Field label="Piece" className="k-grow" style={{ minWidth: 200 }}><select className="k-in" value={part} onChange={(e) => setPart(e.target.value)}>{PARTS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Color" className="k-grow" style={{ minWidth: 160 }}><select className="k-in" value={color} onChange={(e) => setColor(Number(e.target.value))}>{COLORS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="How many" style={{ width: 110 }}><input className="k-in" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
          <Button tone="dark" type="submit">Put them in</Button>
        </form>
      ) : (
        <div style={{ marginTop: 20, display: 'grid', gap: 12, maxWidth: 720 }}>
          <Field label="Paste a Rebrickable CSV or BrickLink XML"><textarea className="k-in" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Part,Color,Quantity" style={{ display: 'block', resize: 'vertical' }} /></Field>
          <div className="k-row k-wrap">
            <Button tone="dark" disabled={!paste.trim()} onClick={() => bringIn(paste, 'that list')}>Bring it in</Button>
            <Button onClick={() => file.current?.click()}>Choose a file</Button>
            <Button onClick={() => setPaste('Part,Color,Quantity\n3001,4,10\n3003,1,6')}>Try an example</Button>
            <input ref={file} type="file" accept=".csv,.xml,.txt" hidden onChange={async (e) => { const el = e.target, f = el.files?.[0]; if (f) bringIn(await f.text(), f.name); el.value = ''; }} />
          </div>
        </div>
      )}
      {msg && <p className={`k-note ${msg.ok ? 'good' : 'bad'}`} role="status" style={{ marginTop: 16 }}>{msg.text}</p>}
      <p className="k-sm k-mut" style={{ marginTop: 16 }}>Demo collections are made up for trying Kitmi. They are not official set inventories.</p>
    </section>
  );
}
