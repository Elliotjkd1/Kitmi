import { useEffect, useState } from 'react';

/** What the designer is doing, in the buyer's words. */
export type Phase = 'design' | 'build' | 'fix' | 'finish';

const STEPS: { id: Phase; label: string }[] = [
  { id: 'design', label: 'Sketching your idea' },
  { id: 'build', label: 'Snapping real bricks together' },
  { id: 'fix', label: 'Fixing anything wobbly' },
  { id: 'finish', label: 'Pricing parts & writing steps' },
];

const TIPS = [
  'Every brick is a real part number you can buy.',
  'Kitmi checks that every brick is held by studs, so nothing floats.',
  'Small, detailed models beat big blocky ones. Ask for “more detail”.',
  'Tip: name 2–3 signature features, like “a round window and a red door”.',
  'Already own bricks? Add them under My bricks and only pay for what’s missing.',
  'Each design comes with step-by-step picture instructions.',
];

/** Three bricks dropping onto a plate, on a loop. Pure SVG + CSS, no assets. */
export function BrickStack({ size = 96 }: { size?: number }) {
  return (
    <svg className="brick-stack" width={size} height={size} viewBox="0 0 96 96" aria-hidden>
      <rect className="bs-plate" x="8" y="78" width="80" height="8" rx="2" />
      {[16, 32, 48, 64, 80].map((x) => <rect key={x} className="bs-plate-stud" x={x - 4} y="74" width="8" height="4" rx="1.5" />)}
      <g className="bs-b1"><rect x="14" y="58" width="44" height="20" rx="3" /><rect x="20" y="53" width="10" height="5" rx="2" /><rect x="42" y="53" width="10" height="5" rx="2" /></g>
      <g className="bs-b2"><rect x="38" y="38" width="44" height="20" rx="3" /><rect x="44" y="33" width="10" height="5" rx="2" /><rect x="66" y="33" width="10" height="5" rx="2" /></g>
      <g className="bs-b3"><rect x="24" y="18" width="22" height="20" rx="3" /><rect x="30" y="13" width="10" height="5" rx="2" /></g>
    </svg>
  );
}

export default function BuildLoader({ phase, model, detail }: { phase: Phase | null; model?: string; detail?: string }) {
  const [secs, setSecs] = useState(0);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  useEffect(() => {
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    const u = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 7000);
    return () => { clearInterval(t); clearInterval(u); };
  }, []);
  // a quick local rebuild (no designer call) gets just the bricks
  if (!phase) return <div className="busy" role="status"><BrickStack size={64} /><span className="sr-only">Building…</span></div>;
  const at = STEPS.findIndex((s) => s.id === phase);
  return (
    <div className="busy" role="status" aria-live="polite">
      <div className="loader-card">
        <BrickStack />
        <div className="loader-title">{STEPS[at].label}…</div>
        <ol className="loader-steps">
          {STEPS.map((s, i) => <li key={s.id} className={i < at ? 'done' : i === at ? 'now' : ''}><span className="dot" aria-hidden />{s.label}</li>)}
        </ol>
        {detail && <div className="loader-detail">{detail}</div>}
        <div className="loader-tip">{TIPS[tip]}</div>
        <div className="loader-meta">{model ? `${model} · ` : ''}{secs}s · designs usually take about a minute</div>
      </div>
    </div>
  );
}
