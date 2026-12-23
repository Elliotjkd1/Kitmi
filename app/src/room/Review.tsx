import { useEffect, useMemo, useRef, useState } from 'react';
import { describeChanges } from '../engine/diff';
import type { DesignResult } from '../engine/generate';
import { viewOf } from '../engine/view';
import { versionPicture } from '../lib/pictures';
import { Button, Mark } from '../ui';

function Shot({ id, result, title, tone }: { id: string; result: DesignResult; title: string; tone: string }) {
  const [pic, setPic] = useState<string | null | undefined>(undefined); // undefined: being drawn; null: no 3D here
  useEffect(() => {
    let live = true;
    void versionPicture(id, () => ({ placements: result.placements, view: viewOf(result.intent.script.plan?.view) })).then((url) => { if (live) setPic(url); });
    return () => { live = false; };
  }, [id, result]);
  return (
    <figure className="k-shot" style={{ background: tone }}>
      <figcaption className="k-h3">{title}</figcaption>
      <div>{pic ? <img src={pic} alt={`${title}: ${result.pieces} pieces`} /> : <span style={{ opacity: 0.35 }}><Mark shape="house" size={90} /></span>}</div>
    </figure>
  );
}

/** A finished change waits here until the person keeps it. The build they had is not touched before that. */
export default function Review({ request, before, after, beforeId, afterId, onKeep, onBack }: { request: string; before: DesignResult; after: DesignResult; beforeId: string; afterId: string; onKeep: () => void; onBack: () => void }) {
  const { facts, notes } = useMemo(() => describeChanges(before, after), [before, after]);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  return (
    <main className="k-review" data-testid="review">
      <div className="k-row k-wrap" style={{ gap: '6px 20px' }}>
        <h1 ref={title} tabIndex={-1} className="k-d2 k-grow" style={{ outline: 'none', minWidth: 240 }}>Keep this change?</h1>
        <Button size="s" onClick={onBack}>Go back</Button>
      </div>
      <p style={{ overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>You asked: “{request}”</p>
      <div className="k-shots"><Shot id={beforeId} result={before} title="Before" tone="var(--peri-50)" /><Shot id={afterId} result={after} title="After" tone="var(--peri-100)" /></div>
      <div className="k-row k-wrap" style={{ alignItems: 'flex-start', gap: '14px 48px' }}>
        <table className="k-table" style={{ width: 'auto', minWidth: 280 }}>
          <thead><tr><th><span className="k-sr">What</span></th><th className="r">Before</th><th className="r">After</th></tr></thead>
          <tbody>{facts.map((f) => <tr key={f.label}><td>{f.label}</td><td className="r">{f.before}</td><td className="r">{f.same ? f.after : <b>{f.after}</b>}</td></tr>)}</tbody>
        </table>
        <ul className="k-grow" data-testid="changes" style={{ display: 'grid', gap: 6, minWidth: 240, maxWidth: 560 }}>{notes.map((n) => <li key={n} style={{ overflowWrap: 'anywhere' }}>{n}</li>)}</ul>
        <div style={{ marginLeft: 'auto' }}><Button tone="go" size="lg" onClick={onKeep}>Keep the change</Button></div>
      </div>
    </main>
  );
}
