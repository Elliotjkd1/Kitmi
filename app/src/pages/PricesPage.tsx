import { useDeferredValue, useMemo } from 'react';
import { PARTS } from '../engine/catalog';
import { generateDesign } from '../engine/generate';
import { emptyInventory } from '../engine/inventory';
import { DEFAULT_PRICING, SUPPLIERS, type PricingConfig } from '../engine/pricing';
import { costRows } from '../lib/facts';
import { IDEAS, ideaIntent } from '../lib/ideas';
import { billingNote, pickModel, refreshAi, useAi } from '../lib/useAi';
import { money } from '../lib/util';
import { currentProject, latestIntent, useStore } from '../state/store';
import { Button, Field, OptionGroup } from '../ui';

const FIELDS: { key: keyof PricingConfig; label: string; step: number; pct?: boolean; help: string }[] = [
  { key: 'packaging', label: 'Box, per kit ($)', step: 0.25, help: 'Box, bags and labels (research estimate about $2.25).' },
  { key: 'instructionsPrint', label: 'Printed plan ($)', step: 0.25, help: 'Zero while the plan is a download.' },
  { key: 'laborRate', label: 'Work, per hour ($)', step: 1, help: 'What the supplier is assumed to charge for picking and packing.' },
  { key: 'laborBaseMin', label: 'Minutes per kit', step: 1, help: 'Handling and packing one order.' },
  { key: 'laborPerLotMin', label: 'Minutes per kind of piece', step: 0.05, help: 'Picking each part in each color.' },
  { key: 'laborPerPieceMin', label: 'Minutes per piece', step: 0.01, help: 'Counting and checking.' },
  { key: 'paymentPct', label: 'Card fee (%)', step: 0.1, pct: true, help: 'Stripe standard 2.9%.' },
  { key: 'paymentFixed', label: 'Card fee, fixed ($)', step: 0.05, help: 'Stripe standard $0.30.' },
  { key: 'aiCostPerDesign', label: 'Designer cost ($)', step: 0.01, help: 'What one design costs to make.' },
  { key: 'replacementPct', label: 'Spare-piece fund (%)', step: 0.5, pct: true, help: 'For missing or damaged pieces.' },
  { key: 'cac', label: 'Finding a customer ($)', step: 1, help: 'Ads, content and promotions per order.' },
  { key: 'targetMargin', label: 'Left over (%)', step: 1, pct: true, help: 'The price is worked out so this share is left over.' },
  { key: 'digitalPrice', label: 'Plan only, price ($)', step: 1, help: 'Fixed price for just the building plan.' },
];
const summary = { cursor: 'pointer', padding: '10px 0' };

export default function PricesPage() {
  const { state, dispatch } = useStore();
  const cfg = state.pricing;
  const set = (patch: Partial<PricingConfig>) => dispatch({ type: 'setPricing', pricing: { ...cfg, ...patch } });
  const project = currentProject(state), open = latestIntent(project);
  const calm = useDeferredValue(cfg); // typing stays quick while the example is priced again
  const kit = useMemo(() => generateDesign({ ...(open ?? ideaIntent(IDEAS[0])), mode: 'market', budget: undefined }, emptyInventory(), calm).quotes.kit, [open, calm]);
  const name = open && project ? project.name : ideaIntent(IDEAS[0]).title;
  const rows = costRows(kit), total = rows.reduce((a, r) => a + (r.amount || 0), 0) || 1;
  const denom = 1 - cfg.targetMargin - cfg.paymentPct;
  const { status, model, checked } = useAi();
  return (
    <main className="k-page" style={{ maxWidth: 1320 }}>
      <h1 className="k-d2">Where the money goes</h1>
      <p style={{ marginTop: 10, fontSize: 19, maxWidth: 620 }}>One plate per cost, for {name} as a complete kit. Change any number below and every design is priced again.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))', gap: '36px 72px', marginTop: 34, alignItems: 'start' }}>
        <div>
          <p className="k-num" data-testid="kit-price" style={{ fontSize: 72, lineHeight: 1 }}>{money(kit.price)}</p>
          {!kit.feasibleMargin && <p className="k-note bad" role="alert" style={{ marginTop: 12 }}>No price can work: what is left over plus the card fee takes 100% or more. Lower one of them.</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 18 }}>{rows.map((c, i) => (
            <div key={c.label} style={{ height: Math.round(((c.amount || 0) / total) * 420), minHeight: 34, background: c.color, color: i < 2 ? '#fff' : 'var(--ink)', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', font: '700 17px/1.1 var(--display)', transition: 'height .3s' }}><span>{c.label}</span><span>{money(c.amount)}</span></div>)).reverse()}</div>
          <div style={{ height: 9, background: 'var(--peri-400)', borderRadius: '0 0 6px 6px', marginTop: 3 }} />
          <p className="k-sm" style={{ marginTop: 18 }}>Price = all costs, plus finding a customer and the card fee, divided so that {Math.round(cfg.targetMargin * 100)}% is left over. Then rounded up to .99. Orders for missing pieces never include the ones you own.</p>
          <details className="k-sm" style={{ marginTop: 10 }}>
            <summary style={{ ...summary, fontWeight: 600 }}>The exact formula</summary>
            <div style={{ display: 'grid', gap: 10 }}>
              <p><b>Cost of goods</b> = parts + inbound supplier shipping + packaging + printed instructions + labour + outbound shipping + replacement allowance.</p>
              <p><b>Price</b> = (cost of goods + AI cost + acquisition cost + fixed payment fee) ÷ (1 − target margin − payment %), rounded up to .99.</p>
              <p>This makes <b>contribution margin</b> (after payment fees and acquisition) equal the target. Current divisor: {denom.toFixed(3)}{denom <= 0.01 && <b> (impossible: target margin + fees ≥ 100%)</b>}.</p>
              <p><b>Missing-parts orders</b> include only pieces you don’t own; owned pieces are never charged. <b>Digital</b> is a fixed price.</p>
              <p>Shipping is estimated from model weight (≈0.55 g per stud of brick footprint) using USPS Ground Advantage commercial-rate bands (~$6.50 ≤ 8 oz, $8.60 ≤ 1 lb, $10.40 ≤ 2 lb).</p>
            </div>
          </details>
        </div>
        <div style={{ display: 'grid', gap: 22 }}>
          <Field label="Where new pieces come from"><select className="k-in" value={cfg.supplier} onChange={(e) => set({ supplier: e.target.value as PricingConfig['supplier'] })}>{Object.entries(SUPPLIERS).map(([k, v]) => <option key={k} value={k}>{v.short}</option>)}</select></Field>
          <p className="k-sm k-mut" style={{ marginTop: -12 }}>Kitmi keeps no stock: the supplier sends the bricks. {SUPPLIERS[cfg.supplier].note} Pieces cost {SUPPLIERS[cfg.supplier].multiplier}× the base price{SUPPLIERS[cfg.supplier].inboundPerOrder ? `, plus ${money(SUPPLIERS[cfg.supplier].inboundPerOrder)} shipping from sellers per order` : ''}.</p>
          <details open>
            <summary className="k-h3" style={summary}>Change the numbers</summary>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: '14px 18px', marginTop: 8 }}>{FIELDS.map((f) => (
              <Field key={f.key} label={f.label}><input className="k-in" type="number" min={0} step={f.step} title={f.help} value={f.pct ? +(Number(cfg[f.key]) * 100).toFixed(2) : Number(cfg[f.key])}
                onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0) set({ [f.key]: f.pct ? n / 100 : n } as Partial<PricingConfig>); }} /></Field>))}</div>
            <button type="button" className="k-link" style={{ marginTop: 10 }} onClick={() => dispatch({ type: 'setPricing', pricing: DEFAULT_PRICING })}>Put the numbers back</button>
          </details>
          <details>
            <summary className="k-h3" style={summary}>Price of every piece</summary>
            <div style={{ maxHeight: 420, overflow: 'auto' }} tabIndex={0} role="region" aria-label="Price of every piece"><table className="k-table"><thead className="k-sr"><tr><th>Piece</th><th>Part no.</th><th>Base price</th></tr></thead><tbody>{PARTS.map((p) => <tr key={p.id}><td>{p.name}</td><td className="k-mut">{p.id}</td><td className="r">{money(p.basePrice)}</td></tr>)}</tbody></table></div>
            <p className="k-sm k-mut" style={{ marginTop: 10 }}>Sample estimates close to public price-guide levels (Brick 2×4 ≈ $0.15 on BrickLink in December 2026). Less common colors cost 10–30% more. Replace them with live supplier prices before quoting real customers.</p>
          </details>
          <div>
            <h2 className="k-h3">Who designs</h2>
            {status && model ? (
              <>
                <OptionGroup label="Designer" value={model.id} onChange={pickModel} style={{ marginTop: 10 }} options={(status.options?.length ? status.options : [model]).map((o) => ({ id: o.id, title: <b className="k-h3">{o.short}</b>, note: <span className="k-mut">{[o.label !== o.short && o.label, billingNote(o)].filter(Boolean).join('. ')}</span> }))} />
                <p className="k-sm k-mut" style={{ marginTop: 10 }}>To add another, see “Connect an AI designer” in the README.</p>
              </>
            ) : checked ? (
              <div className="k-note" style={{ marginTop: 10 }}><p><b>No designer is connected.</b> Kitmi can use ChatGPT (Codex), OpenAI, Claude, or a free model on this computer with Ollama. Follow “Connect an AI designer” in the README, restart the app, then check again.</p><div style={{ marginTop: 12 }}><Button onClick={() => void refreshAi()}>Check again</Button></div></div>
            ) : <p className="k-sm k-mut" style={{ marginTop: 10 }}>Looking for designers.</p>}
          </div>
        </div>
      </div>
    </main>
  );
}
