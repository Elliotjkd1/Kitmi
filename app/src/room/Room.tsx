import { useEffect, useRef, useState } from 'react';
import Header from '../components/Header';
import { IDEAS, IDEAS_DESIGNER, buildIdea, type Idea } from '../lib/ideas';
import { go, type Page } from '../lib/route';
import { useNarrow } from '../lib/useMedia';
import { PENDING_PROMPT_KEY } from '../lib/util';
import { reducedMotion } from '../stage/stage';
import { Stage, type StageHandle } from '../ui';
import HomeBelow from './HomeBelow';
import HomeTop from './HomeTop';

export default function Room({ page }: { page: Page }) {
  const narrow = useNarrow();
  const stage = useRef<StageHandle>(null);
  const prompt = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  const [idea, setIdea] = useState(IDEAS[0]);
  const [text, setText] = useState('');
  const [turning, setTurning] = useState(false);
  const build = buildIdea(idea);
  useEffect(() => { stage.current?.assemble(1700, () => setTurning(true)); }, [idea]);
  const pick = (i: Idea) => { setText(i.prompt); setTurning(false); if (i.id === idea.id) stage.current?.assemble(1700, () => setTurning(true)); else stage.current?.lift(420, () => setIdea(i)); };
  const toTop = () => { window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); prompt.current?.querySelector('textarea')?.focus({ preventScroll: true }); };
  const g = narrow ? { cx: 0.5, cy: 0.57, fill: 0.9, hz: '61%' } : { cx: 0.72, cy: 0.46, fill: 0.72, hz: '58%' };
  return (
    <>
      <div className="k-roomy is-home">
        <div className="k-bench" style={{ top: g.hz }} />
        <Stage ref={stage} placements={build.placements} frame={g} autoRotate={turning} onReady={(ok) => setFlat(!ok)} label={`${build.intent.title}, a brick model. Drag to turn it.`} />
        {flat && <img src={idea.picture} alt={build.intent.title} style={{ position: 'absolute', left: `${g.cx * 100}%`, top: `${g.cy * 100}%`, transform: 'translate(-50%,-50%)', height: `${g.fill * (narrow ? 66 : 112)}%`, maxWidth: narrow ? '100%' : 'none', objectFit: 'contain' }} />}
        <Header page={page} build="home" />
        <HomeTop text={text} setText={setText} busy={false} narrow={narrow} promptRef={prompt} credit={`${build.intent.title}, designed by ${IDEAS_DESIGNER}`}
          onIdea={() => pick(IDEAS[(IDEAS.indexOf(idea) + 1) % IDEAS.length])} onBuild={() => { sessionStorage.setItem(PENDING_PROMPT_KEY, text.trim()); go('studio'); }} />
      </div>
      <HomeBelow onPick={(i) => { pick(i); toTop(); }} onTop={toTop} />
    </>
  );
}
