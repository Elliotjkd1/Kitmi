import { useEffect, useMemo, useRef } from 'react';
import { colorName, partName } from '../../engine/catalog';
import type { DesignResult } from '../../engine/generate';
import { printInstructions } from '../../lib/print';
import { Button, Piece } from '../../ui';

export default function Steps({ result, step, name, onStep, onFinish }: { result: DesignResult; step: number; name: string; onStep: (n: number) => void; onFinish: () => void }) {
  const last = step >= result.steps.length;
  const byUid = useMemo(() => new Map(result.placements.map((p) => [p.uid, p])), [result.placements]);
  const uids = result.steps[step - 1]?.uids ?? [];
  const kinds = new Map<string, { part: string; color: number; qty: number }>();
  for (const u of uids) { const p = byUid.get(u)!, k = `${p.part}|${p.color}`; const e = kinds.get(k); if (e) e.qty++; else kinds.set(k, { part: p.part, color: p.color, qty: 1 }); }
  // "Start building" disappears when this opens: hand a keyboard straight to Next
  const next = useRef<HTMLDivElement>(null);
  useEffect(() => { if (document.activeElement === document.body) next.current?.querySelector<HTMLButtonElement>('.k-go')?.focus({ preventScroll: true }); }, []);
  return (
    <div className="k-steps" style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 40px', alignItems: 'center', padding: '22px clamp(14px,3vw,40px)', minHeight: '100%' }}>
      <div style={{ flex: 'none', minWidth: 120 }}>
        <span className="k-num" data-testid="step" style={{ fontSize: 'clamp(48px,5.4vw,76px)', lineHeight: 0.9 }}>{step}</span>
        <p className="k-sm">of {result.steps.length} steps</p>
        <button type="button" className="k-link k-hide-s" style={{ padding: '6px 0', minHeight: 36, fontSize: 15 }} onClick={() => void printInstructions(result, name)}>Print them all</button>
      </div>
      <div className="k-grow k-steps-p" style={{ minWidth: 260 }}>
        <h2 className="k-h3" aria-live="polite" style={{ marginBottom: 10 }}>{uids.length === 1 ? 'Add this piece' : `Add these ${uids.length} pieces`}</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {[...kinds.values()].sort((a, b) => b.qty - a.qty).map((p) => (
            <div key={`${p.part}|${p.color}`} className="k-cell" style={{ width: 128, minHeight: 0, cursor: 'default' }}>
              <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}><Piece part={p.part} color={p.color} /><b className="k-num" style={{ fontSize: 24 }}>{p.qty}×</b></span>
              <span>{partName(p.part)}</span><span className="k-mut">{colorName(p.color)}</span>
            </div>
          ))}
        </div>
        {/* phones have no room beside the number */}
        <button type="button" className="k-link k-only-s" onClick={() => void printInstructions(result, name)}>Print them all</button>
      </div>
      <div ref={next} className="k-row" style={{ flex: 'none', marginLeft: 'auto' }}>
        <Button size="lg" disabled={step <= 1} onClick={() => onStep(step - 1)}>Back</Button>
        <Button tone="go" size="lg" face={{ minWidth: 130 }} onClick={() => (last ? onFinish() : onStep(step + 1))}>{last ? 'Finish' : 'Next'}</Button>
      </div>
    </div>
  );
}
