import { useState } from 'react';
import type { DesignResult } from '../engine/generate';
import { PRODUCT_NAME, costRows, type Product } from '../lib/facts';
import { money, pct } from '../lib/util';
import { uid, useStore, type Project, type SimOrder } from '../state/store';
import { Button, Mark, Modal } from '../ui';

const summary = { cursor: 'pointer', padding: '10px 0', fontWeight: 600 };

export default function OrderModal({ result, project, product, onClose }: { result: DesignResult; project: Project; product: Product; onClose: () => void }) {
  const { dispatch } = useStore();
  const [order, setOrder] = useState<SimOrder | null>(null);
  const q = result.quotes[product];
  const place = () => {
    const o: SimOrder = { id: `SIM-${uid('').slice(-6).toUpperCase()}`, at: Date.now(), projectId: project.id, product, total: q.price, pieces: q.pieces };
    dispatch({ type: 'addOrder', order: o });
    setOrder(o);
  };
  const founder: [string, string][] = [
    ['Cost', money(q.cogs)], ['Gross profit', `${money(q.grossProfit)}, ${pct(q.grossMargin)}`], ['Card fees', money(q.paymentFees)],
    ['Finding a customer (assumed)', money(q.cac)], ['Left over', `${money(q.contribution)}, ${pct(q.contributionMargin)}`],
  ];
  return (
    <Modal labelledBy="order-title" onClose={onClose}>
      {order ? (
        <div style={{ textAlign: 'center' }} role="status">
          <div style={{ display: 'grid', placeItems: 'center', marginBottom: 8 }}><Mark shape="house" size={120} /></div>
          <h2 id="order-title" className="k-d2">Practice order placed</h2>
          <p style={{ margin: '12px 0 22px' }}>{order.id}, {money(order.total)}. Saved on your shelf. Nothing was charged or sent.</p>
          <Button tone="go" size="lg" onClick={onClose}>Done</Button>
        </div>
      ) : (
        <>
          <h2 id="order-title" className="k-h">{project.name}</h2>
          <p style={{ marginTop: 4 }}>{product === 'digital' ? 'Steps and parts list' : `${product === 'kit' ? PRODUCT_NAME.kit : 'Missing pieces only'}, ${q.pieces} pieces`}</p>
          <div style={{ background: '#fff', borderRadius: 6, padding: '14px 16px', margin: '18px 0', display: 'grid', gap: 7 }}>
            {costRows(q).map((c) => <div key={c.label} className="k-row k-sm"><span className="k-grow">{c.label}</span><b>{money(c.amount)}</b></div>)}
            <div className="k-row" style={{ borderTop: '3px solid var(--peri-100)', paddingTop: 9, marginTop: 3 }}><b className="k-grow k-h3">Total</b><b className="k-num" style={{ fontSize: 26 }}>{money(q.price)}</b></div>
          </div>
          <details className="k-sm" style={{ marginBottom: 14 }}><summary style={summary}>Founder view</summary>
            <div style={{ display: 'grid', gap: 5 }}>{founder.map(([k, v]) => <div key={k} className="k-row"><span className="k-grow">{k}</span><b>{v}</b></div>)}</div>
          </details>
          <p className="k-note warn k-sm">This is a practice order. No payment, no personal details, nothing leaves this computer.{product !== 'digital' && ' A real box would hold small parts, not for children under 3.'}</p>
          <div className="k-row k-wrap" style={{ marginTop: 20, justifyContent: 'flex-end' }}>
            <button type="button" className="k-link" onClick={onClose}>Not now</button>
            <Button tone="go" size="lg" disabled={!Number.isFinite(q.price)} onClick={place}>Place practice order</Button>
          </div>
        </>
      )}
    </Modal>
  );
}
