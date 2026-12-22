import type { RefObject } from 'react';
import { hear } from '../lib/words';
import { Prompt } from '../ui';

const onBench = { color: 'var(--ink)', textDecorationColor: 'var(--peri-500)' };

/** Home, above the bench edge: the question, and the one line to answer it. */
export default function HomeTop({ text, setText, onBuild, onIdea, busy, narrow, credit, promptRef }: {
  text: string; setText: (t: string) => void; onBuild: () => void; onIdea: () => void; busy: boolean; narrow: boolean; credit: string; promptRef: RefObject<HTMLDivElement | null>;
}) {
  const { heard, missing } = hear(text);
  return (
    <main style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', flexDirection: 'column', padding: '0 clamp(16px,4vw,64px) 28px', pointerEvents: 'none' }}>
      <div style={{ maxWidth: 620, paddingTop: 'clamp(4px,3.5vh,40px)' }}>
        <h1 className="k-d1">What should we build?</h1>
        <p style={{ marginTop: 18, maxWidth: 420, fontSize: 20, lineHeight: 1.45 }}>Say anything. Kitmi designs it in real bricks, then shows you every piece and every step.</p>
      </div>
      <div ref={promptRef} style={{ marginTop: 'auto', pointerEvents: 'auto', maxWidth: 1120, width: '100%' }}>
        <div className="k-heard" role="group" aria-label="What Kitmi heard" style={{ padding: '0 12px', minHeight: 44 }}>
          {heard.map((h) => <button type="button" key={h.id} className="k-word b" title={h.hint} aria-label={`${h.label}. ${h.hint}`} onClick={() => setText(h.next)}>{h.label}</button>)}
          {missing.map((m) => <button type="button" key={m.id} className="k-slot" onClick={() => setText(m.next)}>+ {m.label}</button>)}
        </div>
        <Prompt id="idea" label="Your idea" value={text} onChange={setText} onSubmit={onBuild} busy={busy} action="Build it" placeholder={narrow ? 'A cozy bakery' : 'A cozy bakery with a striped awning'} />
        <div className="k-row k-wrap" style={{ justifyContent: 'space-between', marginTop: 6, gap: '0 20px' }}>
          <button type="button" className="k-link" style={onBench} onClick={onIdea}>Show me an idea</button>
          {busy ? <a className="k-link" style={onBench} href="#/studio">Watch it being designed</a> : <span className="k-sm k-credit">{credit}</span>}
          <a className="k-link k-hide-s" style={onBench} href="#/hello">I already have bricks</a>
        </div>
      </div>
    </main>
  );
}
