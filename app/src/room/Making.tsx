import { useEffect, useState, type ReactNode } from 'react';
import type { Phase, Stuck, Work } from '../state/useDesigner';
import { Button, Mark, type MarkShape } from '../ui';

const PHASES: { id: Phase; label: string }[] = [
  { id: 'design', label: 'Sketching your idea' }, { id: 'build', label: 'Snapping real bricks together' },
  { id: 'fix', label: 'Fixing anything wobbly' }, { id: 'finish', label: 'Counting pieces, writing steps' },
];
const TIPS = [
  'Kitmi checks that every brick is held by studs, so nothing floats.',
  'Name two or three things you care about, like a round window and a red door.',
  'Every piece has a real part number you can look up and buy.',
  'Small and detailed beats big and blocky.',
];
const SHAPES: MarkShape[] = ['fox', 'house', 'bridge', 'k'];
export const onBench = { color: 'var(--ink)', textDecorationColor: 'var(--peri-500)' };

function Frame({ idea, shape, narrow, children }: { idea: string; shape: MarkShape; narrow: boolean; children: ReactNode }) {
  return (
    <main style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 20px 28px', textAlign: 'center' }}>
      <p style={{ font: '700 24px/1.3 var(--display)', maxWidth: 640, marginTop: 8, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>“{idea}”</p>
      <div style={{ flex: 1, display: 'grid', placeItems: 'center', width: '100%', minHeight: 200 }}><Mark shape={shape} size={narrow ? 150 : 210} on="bench" /></div>
      {children}
    </main>
  );
}

export function Making({ work, designer, narrow }: { work: Work; designer: string; narrow: boolean }) {
  const [beat, setBeat] = useState(0); // one beat = 950 ms, the time the mark holds a shape
  useEffect(() => { const t = setInterval(() => setBeat((n) => n + 1), 950); return () => clearInterval(t); }, []);
  const [now, setNow] = useState(work.started);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const seconds = Math.max(0, Math.round((now - work.started) / 1000));
  const at = PHASES.findIndex((p) => p.id === work.phase);
  return (
    <Frame idea={work.request} shape={beat ? SHAPES[(beat - 1) % 4] : 'k'} narrow={narrow}>
      <h1 className="k-d2" role="status">{PHASES[at].label}</h1>
      <ol style={{ display: 'flex', gap: 3, width: 'min(520px,100%)', marginTop: 22 }} aria-label="Progress">
        {PHASES.map((p, i) => <li key={p.id} style={{ flex: 1, height: 16, borderRadius: 3, background: i < at ? 'var(--peri-600)' : i === at ? 'var(--butter-300)' : 'rgba(43,36,86,.16)', transition: 'background .2s' }}><span className="k-sr">{p.label}{i < at ? ', done' : i === at ? ', now' : ''}</span></li>)}
      </ol>
      <p style={{ marginTop: 18, maxWidth: 520 }}>{work.detail || TIPS[Math.floor((beat * 0.95) / 7) % TIPS.length]}</p>
      <p className="k-sm" style={{ marginTop: 6 }}>{designer} is designing. Usually about a minute. <span className="k-num">{seconds} s</span> so far.</p>
    </Frame>
  );
}

export function StuckScreen({ stuck, hasBuild, narrow, onRetry, onDesigner, onBack }: { stuck: Stuck; hasBuild: boolean; narrow: boolean; onRetry: () => void; onDesigner: () => void; onBack: () => void }) {
  const back = hasBuild ? 'Back to my build' : 'Back to my idea';
  const say = {
    failed: { title: 'The designer dropped a brick', text: `${stuck.reason.replace(/\.?$/, '.')} Your idea is safe, so you can just try again.`, action: 'Try again', go: onRetry },
    stopped: { title: 'This design was interrupted', text: 'It stopped before it was finished. Your idea is safe, so you can just try again.', action: 'Try again', go: onRetry },
    question: { title: 'Kitmi needs a little more', text: stuck.reason, action: 'Change my words', go: onBack },
    none: { title: 'Kitmi needs a designer', text: 'Connect ChatGPT, Claude, OpenAI or a free model on this computer. It draws; Kitmi turns the drawing into bricks.', action: 'Choose a designer', go: onDesigner },
  }[stuck.kind];
  return (
    <Frame idea={stuck.request} shape="k" narrow={narrow}>
      <h1 className="k-d2" role="alert">{say.title}</h1>
      <p style={{ marginTop: 12, maxWidth: 480, overflowWrap: 'anywhere' }}>{say.text}</p>
      <div className="k-row k-wrap" style={{ marginTop: 22, justifyContent: 'center' }}>
        <Button tone="go" size="lg" onClick={say.go}>{say.action}</Button>
        {stuck.kind === 'none' && <button type="button" className="k-link" style={onBench} onClick={onRetry}>Try again</button>}
        {stuck.kind !== 'question' && <button type="button" className="k-link" style={onBench} onClick={onBack}>{back}</button>}
      </div>
    </Frame>
  );
}
