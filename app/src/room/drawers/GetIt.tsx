import type { DesignResult } from '../../engine/generate';
import { SUPPLIERS } from '../../engine/pricing';
import type { DesignIntent } from '../../engine/types';
import { blocker, costRows, have, toBuy, type Product } from '../../lib/facts';
import { colorName, partName } from '../../engine/catalog';
import { day, sourcingLine } from '../../engine/sourcing';
import { printInstructions } from '../../lib/print';
import { go } from '../../lib/route';
import { money } from '../../lib/util';
import { useStore } from '../../state/store';
import { Button, Field, OptionGroup } from '../../ui';

export default function GetIt({ result, name, boxed, product, setProduct, onApply, onOrder }: { result: DesignResult; name: string; boxed: boolean; product: Product; setProduct: (p: Product) => void; onApply: (i: DesignIntent, label: string) => void; onOrder: () => void }) {
  const { state: { pricing }, dispatch } = useStore();
  const src = result.sourcing;
  const { quotes, intent, alternatives } = result;
  const buy = toBuy(result), mine = have(result), q = quotes[product], sup = SUPPLIERS[pricing.supplier];
  const rows = costRows(q), widest = Math.max(...rows.map((r) => r.amount).filter(Number.isFinite), 0.01);
  const stop = blocker(result);
  const unchecked = boxed && intent.mode === 'market'; // everything is priced as new although there are bricks in the box
  const saved = quotes.kit.price - (buy ? quotes.missing.price : 0);
  const price = (n: number) => <span className="k-num" style={{ fontSize: 26 }}>{n ? money(n) : '$0'}</span>;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', gap: '24px 40px', padding: '22px clamp(14px,3vw,40px) 26px', maxWidth: 1180 }}>
      <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
        {(result.status !== 'ok' && result.messages.length > 0 || alternatives.length > 0) && (
          <div className={`k-note ${result.status === 'infeasible' ? 'warn' : ''}`}>
            {result.messages.map((m, i) => <p key={i} className="k-sm" style={{ marginBottom: 6 }}>{m}</p>)}
            {alternatives.length > 0 && <h3 className="k-h3" style={{ margin: '8px 0' }}>Other ways</h3>}
            <ul style={{ display: 'grid', gap: 10 }}>{alternatives.map((a) => (
              <li key={a.label} className="k-row" style={{ alignItems: 'flex-start' }}><span className="k-sm k-grow"><b>{a.label}</b><br />{a.detail}</span>{a.intent && <Button size="s" onClick={() => onApply(a.intent!, `Applied: ${a.label}`)}>Apply</Button>}</li>))}</ul>
          </div>
        )}
        <OptionGroup label="What to order" value={product} onChange={(id) => { if (id === 'missing' && unchecked) onApply({ ...intent, mode: 'hybrid' }, 'Uses your own bricks first.'); else setProduct(id as Product); }} manual={unchecked} options={[
          { id: 'kit', title: <b className="k-h3">All the bricks</b>, note: `${result.pieces} pieces from the supplier to your door, and the plan to download`, right: price(quotes.kit.price) },
          { id: 'missing', title: <b className="k-h3">{buy ? 'Just what I am missing' : 'You have every piece'}</b>, note: unchecked ? 'Choose this to count your own bricks first. Yours are never charged.' : buy ? `${buy} pieces. Yours are never charged.` : 'Nothing to buy', right: unchecked ? undefined : price(buy ? quotes.missing.price : 0), disabled: !buy },
          { id: 'digital', title: <b className="k-h3">Just the plan</b>, note: 'Steps and parts list. Use your own bricks or buy them yourself', right: price(quotes.digital.price) },
        ]} />
      </div>
      <div>
        <h2 className="k-h" data-testid="price">{money(q.price)}</h2>
        <p className="k-sm k-mut" style={{ margin: '4px 0 12px' }}>Estimate, not a live quote.{product !== 'digital' && ` Pieces from ${sup.short}.`}{intent.budget !== undefined && ` Your limit is $${intent.budget}${intent.budgetScope === 'additional' ? ' for new pieces' : ''}.`}</p>
        <div style={{ display: 'grid', gap: 3 }}>{rows.map((c) => (
          <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 15 }}><span aria-hidden="true" style={{ flex: 'none', width: Math.round(((c.amount || 0) / widest) * 130), minWidth: 4, height: 16, borderRadius: 3, background: c.color }} /><span className="k-grow">{c.label}</span><b>{money(c.amount)}</b></div>))}</div>
        <div className="k-row k-wrap" style={{ marginTop: 18 }}>
          <Button tone={stop ? undefined : 'go'} size="lg" disabled={!!stop || !Number.isFinite(q.price)} onClick={onOrder}>Review order</Button>
          <button type="button" className="k-link" onClick={() => go('about')}>How prices work</button>
        </div>
        {stop && <p className="k-sm" style={{ marginTop: 8 }}>{stop.title}. {stop.action === 'Fix the connection' ? 'Fix the connection' : 'Trim it'} first, then you can order it.</p>}
        {intent.mode !== 'market' && <p className="k-sm" style={{ marginTop: 10 }}>{mine} from your box, {buy} to buy. Your bricks in this build are worth about {money(result.ownedValue)}. Using them saves {money(Math.max(0, saved))} against buying everything.</p>}
      </div>
      <div style={{ display: 'grid', gap: 12, alignContent: 'start' }} data-testid="sourcing">
        <h2 className="k-h3">Where the bricks come from</h2>
        <p className="k-sm">Kitmi keeps no stock. Your bricks would go straight from the supplier to your door. The building plan comes separately, as a download.</p>
        <Field label="Supplier">
          <select className="k-in" value={pricing.supplier} onChange={(e) => dispatch({ type: 'setPricing', pricing: { ...pricing, supplier: e.target.value as keyof typeof SUPPLIERS } })}>
            {Object.entries(SUPPLIERS).map(([k, v]) => <option key={k} value={k}>{v.short}</option>)}
          </select>
        </Field>
        <p className="k-sm">{sup.where} {sup.ships}.</p>
        <p className={`k-note k-sm ${src.gaps.length ? 'warn' : ''}`}>{sourcingLine(src)} <span className="k-mut">From saved records of {day(src.asOf)}, not a live stock check.</span></p>
        {src.gaps.length > 0 && <ul className="k-sm" style={{ display: 'grid', gap: 4 }}>{src.gaps.slice(0, 6).map((g) => <li key={`${g.part}|${g.color}`}>{g.qty}× {partName(g.part)}, {colorName(g.color)}{g.instead && `. Made in ${g.instead}`}</li>)}</ul>}
        <button type="button" className="k-link" style={{ justifySelf: 'start' }} onClick={() => void printInstructions(result, name)}>Open the building plan</button>
      </div>
    </div>
  );
}
