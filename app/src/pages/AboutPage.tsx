import { useStore } from '../state/store';
import { DEFAULT_PRICING, SUPPLIERS, type PricingConfig } from '../engine/pricing';
import { PARTS } from '../engine/catalog';
import { money } from '../lib/util';

const FIELDS: { key: keyof PricingConfig; label: string; step: number; pct?: boolean; help: string }[] = [
  { key: 'packaging', label: 'Packaging per kit ($)', step: 0.25, help: 'Box/mailer, bags, labels (research estimate ~$2.25).' },
  { key: 'instructionsPrint', label: 'Printed instructions ($)', step: 0.25, help: 'Full kits only.' },
  { key: 'laborRate', label: 'Labour value ($/hour)', step: 1, help: 'Your time has a cost even if unpaid.' },
  { key: 'laborBaseMin', label: 'Labour base (min/kit)', step: 1, help: 'Order handling, packing.' },
  { key: 'laborPerLotMin', label: 'Labour per lot (min)', step: 0.05, help: 'Picking each unique part/colour.' },
  { key: 'laborPerPieceMin', label: 'Labour per piece (min)', step: 0.01, help: 'Counting and QC.' },
  { key: 'paymentPct', label: 'Payment fee (%)', step: 0.001, pct: true, help: 'Stripe standard 2.9%.' },
  { key: 'paymentFixed', label: 'Payment fixed fee ($)', step: 0.05, help: 'Stripe standard $0.30.' },
  { key: 'aiCostPerDesign', label: 'AI cost per design ($)', step: 0.01, help: '$0 today (local parser).' },
  { key: 'replacementPct', label: 'Replacement allowance (%)', step: 0.005, pct: true, help: 'Missing/damaged piece reserve.' },
  { key: 'cac', label: 'Acquisition cost per order ($)', step: 1, help: 'Ads/content/promo per customer.' },
  { key: 'targetMargin', label: 'Target contribution margin (%)', step: 0.01, pct: true, help: 'Price is solved so contribution ÷ price = this.' },
  { key: 'digitalPrice', label: 'Digital instructions price ($)', step: 1, help: 'Fixed price for the digital product.' },
];

export default function AboutPage() {
  const { state, dispatch } = useStore();
  const cfg = state.pricing;
  const set = (patch: Partial<PricingConfig>) => dispatch({ type: 'setPricing', pricing: { ...cfg, ...patch } });
  const denom = 1 - cfg.targetMargin - cfg.paymentPct;
  return (
    <main className="page">
      <div className="page-head"><div className="grow"><h1>How pricing works</h1><p className="muted" style={{ margin: '4px 0 0' }}>Every price is computed from the stored brick model and these assumptions. Change them and every design re-prices instantly.</p></div>
        <button className="btn" onClick={() => dispatch({ type: 'setPricing', pricing: DEFAULT_PRICING })}>Reset to defaults</button></div>
      <div className="grid2">
        <section className="card panel">
          <h2>Formula</h2>
          <div className="small">
            <p><b>Cost of goods</b> = parts + inbound supplier shipping + packaging + printed instructions + labour + outbound shipping + replacement allowance.</p>
            <p><b>Price</b> = (cost of goods + AI cost + acquisition cost + fixed payment fee) ÷ (1 − target margin − payment %), rounded up to .99.</p>
            <p>This makes <b>contribution margin</b> (after payment fees and acquisition) equal the target. Current divisor: <span className="mono">{denom.toFixed(3)}</span>{denom <= 0.01 && <b style={{ color: 'var(--red-ink)' }}> — impossible: target margin + fees ≥ 100%</b>}.</p>
            <p><b>Missing-parts orders</b> include only pieces you don’t own; owned pieces are never charged. <b>Digital</b> is a fixed price.</p>
            <p>Shipping is estimated from model weight (≈0.55 g per stud of brick footprint) using USPS Ground Advantage commercial-rate bands (~$6.50 ≤ 8 oz, $8.60 ≤ 1 lb, $10.40 ≤ 2 lb).</p>
          </div>
          <label className="field">Supplier profile
            <select className="select" value={cfg.supplier} onChange={(e) => set({ supplier: e.target.value as PricingConfig['supplier'] })}>{Object.entries(SUPPLIERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          </label>
          <table className="data"><thead><tr><th>Profile</th><th className="num">× base</th><th className="num">Inbound/order</th></tr></thead>
            <tbody>{Object.entries(SUPPLIERS).map(([k, v]) => <tr key={k}><td>{v.label}<div className="tiny muted">{v.note}</div></td><td className="num">{v.multiplier}</td><td className="num">{money(v.inboundPerOrder)}</td></tr>)}</tbody></table>
        </section>
        <section className="card panel">
          <h2>Assumptions</h2>
          {FIELDS.map((f) => (
            <label key={f.key} className="field">{f.label}
              <input className="input" type="number" step={f.pct ? f.step * 100 : f.step} min={0} value={f.pct ? +(Number(cfg[f.key]) * 100).toFixed(2) : Number(cfg[f.key])}
                onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0) set({ [f.key]: f.pct ? n / 100 : n } as Partial<PricingConfig>); }} />
              <span className="tiny muted">{f.help}</span>
            </label>
          ))}
        </section>
      </div>
      <section className="card panel">
        <h2>Base part prices (genuine, marketplace-average sample estimates)</h2>
        <table className="data"><thead><tr><th>Part</th><th>ID</th><th className="num">Base price</th></tr></thead>
          <tbody>{PARTS.map((p) => <tr key={p.id}><td>{p.name}</td><td className="mono">{p.id}</td><td className="num">{money(p.basePrice)}</td></tr>)}</tbody></table>
        <div className="tiny muted">Calibrated to public price-guide levels (e.g. Brick 2×4 ≈ $0.15 on BrickLink as of Dec 2026, per docs/research/sourcing-fulfillment.md). Less common colours carry a 10–30% sample premium. Replace with live supplier data before quoting real customers.</div>
      </section>
    </main>
  );
}
