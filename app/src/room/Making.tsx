import { useEffect, useState, type ReactNode } from 'react';
import { stopWork, type Phase, type Stuck, type Work } from '../state/useDesigner';
import { BusyMark, Button, Mark } from '../ui';

const PHASES: { id: Phase; label: string }[] = [
  { id: 'design', label: 'Sketching your idea' }, { id: 'build', label: 'Snapping real bricks together' },
  { id: 'fix', label: 'Fixing anything wobbly' }, { id: 'finish', label: 'Counting pieces, writing steps' },
];
const CHANGES: typeof PHASES = [
  { id: 'design', label: 'Working out what to change' }, { id: 'build', label: 'Swapping the bricks' },
  { id: 'fix', label: 'Fixing anything wobbly' }, { id: 'finish', label: 'Counting the pieces again' },
];
const SLOW = 150; // seconds; real designs with a revision have taken up to 140
const TIPS = [
  'Kitmi checks that every brick is held by studs, so nothing floats.',
  'Name two or three things you care about, like a round window and a red door.',
  'Every piece has a real part number you can look up and buy.',
  'Small and detailed beats big and blocky.',
];
export const onBench = { color: 'var(--ink)', textDecorationColor: 'var(--peri-500)' };

const quote = { font: '700 24px/1.3 var(--display)', maxWidth: 640, marginTop: 8, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' } as const;

function Frame({ idea, mark, children }: { idea: string; mark: ReactNode; children: ReactNode }) {
  return (
    <main style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 20px 28px', textAlign: 'center' }}>
      <p style={quote}>“{idea}”</p>
      <div style={{ flex: 1, display: 'grid', placeItems: 'center', width: '100%', minHeight: 200 }}>{mark}</div>
      {children}
    </main>
  );
}

function Bar({ phases, at }: { phases: typeof PHASES; at: number }) {
  return (
    <ol style={{ display: 'flex', gap: 3, width: 'min(520px,100%)', marginTop: 22 }} aria-label="Progress">
      {phases.map((p, i) => <li key={p.id} style={{ flex: 1, height: 16, borderRadius: 3, background: i < at ? 'var(--peri-600)' : i === at ? 'var(--butter-300)' : 'rgba(43,36,86,.16)', transition: 'background .2s' }}><span className="k-sr">{p.label}{i < at ? ', done' : i === at ? ', now' : ''}</span></li>)}
    </ol>
  );
}

/** A new idea gets the big mark. A change keeps the build on the bench (the stage draws it behind this). */
export function Making({ work, designer, narrow, onStop }: { work: Work; designer: string; narrow: boolean; onStop: () => void }) {
  const [now, setNow] = useState(work.started);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const seconds = Math.max(0, Math.round((now - work.started) / 1000));
  const at = PHASES.findIndex((p) => p.id === work.phase);
  const slow = seconds >= SLOW;
  const time = <><span className="k-num">{seconds} s</span> so far.</>;
  const stop = <button type="button" className="k-link" style={{ ...onBench, marginTop: 4 }} onClick={() => { onStop(); stopWork(); }}>{work.change ? 'Stop and keep my build' : 'Stop'}</button>;
  if (work.change) return (
    <Frame idea={work.request} mark={null}>
      <div className="k-row" style={{ justifyContent: 'center', gap: narrow ? 10 : 16 }}><BusyMark size={narrow ? 40 : 56} on="bench" /><h1 className="k-d2" style={narrow ? { fontSize: 27 } : undefined}>Making your changes</h1></div>
      <Bar phases={CHANGES} at={at} />
      <p role="status" style={{ marginTop: 16, maxWidth: 520 }}><b>{CHANGES[at].label}.</b> {slow ? 'This is taking longer than usual. You can keep waiting, or stop and try again.' : work.detail || 'Your build stays as it is until the new one is ready.'}</p>
      <p className="k-sm" style={{ marginTop: 6 }}>{designer} is changing it. Usually one to two minutes. {time}</p>
      {stop}
    </Frame>
  );
  return (
    <Frame idea={work.request} mark={<BusyMark size={narrow ? 150 : 210} on="bench" />}>
      <h1 className="k-d2" role="status">{PHASES[at].label}</h1>
      <Bar phases={PHASES} at={at} />
      <p style={{ marginTop: 18, maxWidth: 520 }}>{slow ? 'This is taking longer than usual. You can keep waiting, or stop and try again.' : work.detail || TIPS[Math.floor(seconds / 7) % TIPS.length]}</p>
      <p className="k-sm" style={{ marginTop: 6 }}>{designer} is designing. Usually one to two minutes. {time}</p>
      {stop}
    </Frame>
  );
}

export function StuckScreen({ stuck, hasBuild, narrow, onRetry, onDesigner, onBack }: { stuck: Stuck; hasBuild: boolean; narrow: boolean; onRetry: () => void; onDesigner: () => void; onBack: () => void }) {
  const back = hasBuild ? 'Back to my build' : 'Back to my idea';
  const say = {
    failed: { title: 'The designer dropped a brick', text: `${stuck.reason.replace(/\.?$/, '.')} Your idea is safe, so you can just try again.`, action: 'Try again', go: onRetry },
    stopped: { title: hasBuild ? 'This change was interrupted' : 'This design was interrupted', text: hasBuild ? 'It stopped before it was finished. Your build was not changed, and you can try the change again.' : 'It stopped before it was finished. Your idea is safe, so you can just try again.', action: 'Try again', go: onRetry },
    question: { title: 'Kitmi needs a little more', text: stuck.reason, action: 'Change my words', go: onBack },
    none: { title: 'Kitmi needs a designer', text: 'Connect ChatGPT, Claude, OpenAI or a free model on this computer. It draws; Kitmi turns the drawing into bricks.', action: 'Choose a designer', go: onDesigner },
  }[stuck.kind];
  return (
    <Frame idea={stuck.request} mark={<Mark size={narrow ? 150 : 210} on="bench" />}>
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
