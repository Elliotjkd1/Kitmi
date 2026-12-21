import { useMemo, useState } from 'react';
import Viewer3D from '../components/Viewer3D';
import { BRAND, go } from '../App';
import { parseNew } from '../engine/parser';
import { generateDesign } from '../engine/generate';
import { emptyInventory } from '../engine/inventory';
import { DEFAULT_PRICING } from '../engine/pricing';
import { EXAMPLES, PENDING_PROMPT_KEY } from '../lib/util';

const SHOWCASE = 'a castle with two towers, blue roofs and a drawbridge';

export default function Landing() {
  const [text, setText] = useState('');
  const showcase = useMemo(() => {
    const o = parseNew(SHOWCASE);
    return o.intent ? generateDesign(o.intent, emptyInventory(), DEFAULT_PRICING) : null;
  }, []);
  const start = (prompt: string) => {
    if (prompt.trim()) sessionStorage.setItem(PENDING_PROMPT_KEY, prompt.trim());
    go('studio');
  };
  return (
    <main className="landing">
      <section className="hero">
        <div>
          <div className="eyebrow">Custom brick builds, designed from a sentence</div>
          <h1>Describe it. We design the build — even from bricks you already own.</h1>
          <p className="lead">{BRAND} turns a plain-English idea into a real brick model with a parts list, price and step-by-step instructions. Build it from your own collection, buy only the missing pieces, or order the full kit.</p>
          <form className="prompt-box" onSubmit={(e) => { e.preventDefault(); start(text); }}>
            <label htmlFor="hero-prompt" className="sr-only">Describe what you want to build</label>
            <input id="hero-prompt" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. a small red house with a tree on the right" />
            <button className="btn btn-accent" type="submit">Design it</button>
          </form>
          <div className="row wrap" style={{ marginTop: 12 }}>
            {EXAMPLES.slice(0, 3).map((ex) => <button key={ex} className="chip" onClick={() => start(ex)}>{ex.length > 52 ? ex.slice(0, 50) + '…' : ex}</button>)}
          </div>
        </div>
        <div className="hero-viewer">
          {showcase && <Viewer3D placements={showcase.placements} autoRotate />}
          {showcase && <div className="hero-caption">Live engine output: “{SHOWCASE}” — {showcase.placements.length} real bricks · drag to rotate</div>}
        </div>
      </section>

      <section className="section">
        <h2>How it works</h2>
        <p>Every model is generated brick by brick. The parts list, price and instructions are all derived from the same stored model, so they always agree.</p>
        <div className="steps3">
          <div className="card step-card"><div className="num">01</div><h3>Describe</h3><p>Type what you want — subject, colours, size, budget. Refine it in conversation: “make the towers taller”, “keep it under $50”.</p></div>
          <div className="card step-card"><div className="num">02</div><h3>Generate & check</h3><p>The engine composes shapes, converts them into real brick placements, checks overlaps, connections and stability, and prices every piece.</p></div>
          <div className="card step-card"><div className="num">03</div><h3>Build</h3><p>Follow numbered 3D instructions. Use your own bricks, order only what’s missing, or order a complete kit (ordering is simulated in this prototype).</p></div>
        </div>
      </section>

      <section className="section">
        <h2>Three ways to build</h2>
        <div className="modes3">
          <div className="card mode-card" style={{ borderTopColor: 'var(--green)' }}><h3>Build with what I own</h3><p className="small">Add your sets or loose pieces. The design never uses more of a part than you have — if it can’t fit, we shrink or simplify it and tell you what changed.</p></div>
          <div className="card mode-card" style={{ borderTopColor: 'var(--blue)' }}><h3>Mix: mine + missing pieces</h3><p className="small">Uses your bricks first and prices only the missing pieces. Owned pieces are never charged; you see the savings.</p></div>
          <div className="card mode-card" style={{ borderTopColor: 'var(--red)' }}><h3>Complete kit</h3><p className="small">Every piece supplied, priced from a transparent cost model with budget-aware optimisation.</p></div>
        </div>
      </section>

      <section className="section">
        <h2>Try an idea</h2>
        <p>Supported subjects today: castles, towers, houses and shops, cars, spaceships, boats, bridges, stadiums, robots, turtles, dogs, trees, pyramids, walls, hearts and name signs — and combinations of them (“a turtle with a house on its back”).</p>
        <div className="examples-grid">
          {EXAMPLES.map((ex) => <button key={ex} className="card example small" onClick={() => start(ex)}>{ex}</button>)}
        </div>
      </section>

      <div className="disclosure">
        <h3>Prototype & transparency notes</h3>
        <p>{BRAND} is an independent prototype. It is not affiliated with, sponsored or endorsed by the LEGO Group; LEGO® is a trademark of the LEGO Group. Requests are interpreted by a local rule-based parser (no AI model is connected in this build). Prices are estimates from a configurable cost model, not live supplier quotes. Models are checked for overlaps, connections and an estimated stability score, but have not been physically test-built. Checkout is simulated: no payment details are collected and no order is sent anywhere. Small parts — not for children under 3.</p>
      </div>
    </main>
  );
}
