import { useState } from 'react';
import type { DesignResult } from '../engine/generate';
import type { Quote } from '../engine/pricing';
import { money, pct } from '../lib/util';
import { uid, useStore, type Project, type SimOrder } from '../state/store';

type Product = 'kit' | 'missing' | 'digital';

export default function CheckoutModal({ result, project, onClose }: { result: DesignResult; project: Project; onClose: () => void }) {
  const { dispatch } = useStore();
  const hasMissing = result.quotes.missing.pieces > 0;
  const [product, setProduct] = useState<Product>(result.intent.mode === 'market' ? 'kit' : hasMissing ? 'missing' : 'digital');
  const [showEconomics, setShowEconomics] = useState(false);
  const [order, setOrder] = useState<SimOrder | null>(null);
  const q: Quote = result.quotes[product];
  const options: { id: Product; title: string; desc: string; quote: Quote; disabled?: boolean }[] = [
    { id: 'kit', title: 'Complete physical kit', desc: `All ${result.pieces} pieces, sorted and bagged, printed instructions.`, quote: result.quotes.kit },
    { id: 'missing', title: 'Missing pieces only', desc: hasMissing ? `${result.quotes.missing.pieces} pieces you don’t own. Your own bricks are never charged.` : 'You already own every piece in this design.', quote: result.quotes.missing, disabled: !hasMissing },
    { id: 'digital', title: 'Digital design & instructions', desc: 'Step-by-step instructions and parts list; build with your bricks or buy parts yourself.', quote: result.quotes.digital },
  ];
  const place = () => {
    const o: SimOrder = { id: `SIM-${uid('').slice(-6).toUpperCase()}`, at: Date.now(), projectId: project.id, product, total: q.price, pieces: q.pieces };
    dispatch({ type: 'addOrder', order: o });
    setOrder(o);
  };
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label="Simulated checkout" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head"><h2 className="grow" style={{ fontSize: 18 }}>Order “{project.name}”</h2><span className="tag warn">Simulated checkout</span><button className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Close">✕</button></div>
        {order ? (
          <div className="modal-body">
            <div className="callout ok"><b>Simulated order {order.id} recorded locally.</b> Nothing was charged, transmitted or sent to any supplier. In a real launch this is where payment and fulfilment would begin.</div>
            <div className="kv"><span className="k">Product</span><span className="v">{options.find((o) => o.id === order.product)!.title}</span><span className="k">Pieces</span><span className="v">{order.pieces}</span><span className="k total">Total (simulated)</span><span className="v total">{money(order.total)}</span></div>
            <div className="small muted">What would happen next (planned workflow): parts list validated → parts picked from stock or ordered → kit sorted into numbered bags → quality check against the parts list → packed and shipped (USPS) → missing-piece replacement on request.</div>
            <div className="row"><span className="grow" /><button className="btn btn-primary" onClick={onClose}>Done</button></div>
          </div>
        ) : (
          <div className="modal-body">
            {options.map((o) => (
              <label key={o.id} className={`product-opt ${product === o.id ? 'on' : ''}`} style={{ opacity: o.disabled ? 0.5 : 1 }}>
                <input type="radio" name="product" checked={product === o.id} disabled={o.disabled} onChange={() => setProduct(o.id)} />
                <div><b>{o.title}</b><div className="small muted">{o.desc}</div></div>
                <div className="price-big" style={{ fontSize: 20 }}>{o.disabled ? '—' : money(o.quote.price)}</div>
              </label>
            ))}
            <div className="card panel" style={{ padding: 14 }}>
              <div className="subhead">Itemised estimate</div>
              <div className="kv">
                {product !== 'digital' && <>
                  <span className="k">Parts ({q.pieces} pieces, {q.lots} lots)</span><span className="v">{money(q.partsCost)}</span>
                  <span className="k">Picking, sorting & QC labour</span><span className="v">{money(q.labor)}</span>
                  <span className="k">Packaging{product === 'kit' ? ' & printed instructions' : ''}</span><span className="v">{money(q.packaging + q.instructions)}</span>
                  {q.inbound > 0 && <><span className="k">Inbound supplier shipping</span><span className="v">{money(q.inbound)}</span></>}
                  <span className="k">Shipping to you (USPS est.)</span><span className="v">{money(q.shipping)}</span>
                  <span className="k">Replacement-part allowance</span><span className="v">{money(q.replacement)}</span>
                  <span className="k">Service, payment processing & margin</span><span className="v">{money(q.price - q.cogs)}</span>
                </>}
                {product === 'digital' && <><span className="k">Digital instructions + parts list</span><span className="v">{money(q.price)}</span></>}
                <span className="k total">Total (estimate)</span><span className="v total">{money(q.price)}</span>
              </div>
              <label className="toggle small" style={{ marginTop: 6 }}><input type="checkbox" checked={showEconomics} onChange={() => setShowEconomics(!showEconomics)} />Show business economics (founder view)</label>
              {showEconomics && (
                <div className="kv small">
                  <span className="k">Cost of goods</span><span className="v">{money(q.cogs)}</span>
                  <span className="k">Gross profit / margin</span><span className="v">{money(q.grossProfit)} · {pct(q.grossMargin)}</span>
                  <span className="k">Payment fees (2.9% + $0.30)</span><span className="v">{money(q.paymentFees)}</span>
                  <span className="k">Customer acquisition (assumed)</span><span className="v">{money(q.cac)}</span>
                  <span className="k">Contribution profit / margin</span><span className="v">{money(q.contribution)} · {pct(q.contributionMargin)}</span>
                </div>
              )}
            </div>
            <div className="callout warn small">This prototype does not collect payment details or personal information, and nothing is sent to a supplier. Prices are estimates. Physical kits contain small parts — not for children under 3.</div>
            <div className="row"><span className="grow" /><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-accent" onClick={place} disabled={!Number.isFinite(q.price)}>Place simulated order</button></div>
          </div>
        )}
      </div>
    </div>
  );
}
