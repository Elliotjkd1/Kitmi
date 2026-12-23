import { useState, type ReactNode } from 'react';
import { Button, Confirm, Drawer, DrawerFronts, Field, Mark, Modal, OptionGroup, Piece, Prompt, Rail, Slider, Stack, Stage, StudSwitch, type MarkShape } from '../ui';
import { IDEAS, buildIdea } from '../lib/ideas';

const Box = ({ title, children }: { title: string; children: ReactNode }) => <section style={{ display: 'grid', gap: 14, alignContent: 'start' }}><h2 className="k-h3">{title}</h2>{children}</section>;

/** Hidden page (#/ui): every component in every state. */
export default function UiPage() {
  const [text, setText] = useState('a lighthouse, 150 pieces');
  const [step, setStep] = useState<number | null>(14);
  const [rail, setRail] = useState<'a' | 'b' | 'c'>('b');
  const [on, setOn] = useState(true);
  const [n, setN] = useState(160);
  const [opt, setOpt] = useState<string>('kit');
  const [open, setOpen] = useState<string | null>('steps');
  const [modal, setModal] = useState<'plain' | 'confirm' | null>(null);
  return (
    <main className="k-page">
      <h1 className="k-d2">Working parts</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: '40px 56px', marginTop: 28 }}>
        <Box title="Button">
          <div className="k-row k-wrap"><Button tone="go" size="lg">Build it</Button><Button tone="dark">Change it</Button><Button>Back</Button><Button size="s">Reset view</Button><Button tone="bad">Delete</Button></div>
          <div className="k-row k-wrap"><Button aria-pressed="true">Pressed</Button><Button busy tone="go">Build it</Button><Button disabled tone="go">Disabled</Button><Button icon size="s" aria-label="More">+</Button><button className="k-link">A link</button></div>
        </Box>
        <Box title="Tray"><Field label="Set number"><input className="k-in" placeholder="SAMPLE-STARTER" /></Field><Field label="With a mistake" error="Kitmi does not have that set yet."><input className="k-in" defaultValue="99999" /></Field></Box>
        <Box title="Prompt"><Prompt id="ui-prompt" label="Your idea" value={text} onChange={setText} onSubmit={() => setText('')} action="Build it" /></Box>
        <Box title="Rail"><Rail label="Whose bricks" value={rail} onChange={setRail} options={[{ id: 'a', label: 'All new' }, { id: 'b', label: 'Mine + new' }, { id: 'c', label: 'Only mine' }]} /></Box>
        <Box title="Stud switch"><StudSwitch checked={on} onChange={setOn} title="Smooth tops" note="Covers the studs with flat tiles" /><StudSwitch checked={!on} onChange={(v) => setOn(!v)} title="Color swaps" /></Box>
        <Box title="Slider"><Slider label="Pieces" min={40} max={800} step={20} value={n} onChange={setN} /><p><span className="k-num">{n}</span> pieces</p></Box>
        <Box title="Option"><OptionGroup label="What to order" value={opt} onChange={setOpt} options={[{ id: 'kit', title: <b className="k-h3">Everything in a box</b>, note: 'All 159 pieces', right: <span className="k-num" style={{ fontSize: 26 }}>$59.99</span> }, { id: 'digital', title: <b className="k-h3">Just the steps</b>, right: <span className="k-num" style={{ fontSize: 26 }}>$9.00</span> }, { id: 'missing', title: <b className="k-h3">You have every piece</b>, note: 'Nothing to buy', right: <span className="k-num" style={{ fontSize: 26 }}>$0</span>, disabled: true }]} /></Box>
        <Box title="Mark"><div className="k-row k-wrap" style={{ gap: 28 }}>{(['k', 'fox', 'house', 'bridge'] as MarkShape[]).map((s) => <Mark key={s} shape={s} size={72} />)}</div><div style={{ background: 'var(--peri-300)', padding: 28, borderRadius: 10 }}><Mark shape="fox" size={96} on="bench" /></div></Box>
        <Box title="Stack"><button className="k-link" onClick={() => setStep(null)}>Show the whole build</button><div style={{ display: 'flex', gap: 40, height: 300 }}><Stack steps={26} value={step} onChange={setStep} /><Stack steps={26} value={null} onChange={setStep} /><Stack steps={240} value={120} onChange={() => {}} label="240 steps" /></div></Box>
        <Box title="Pieces and tags"><div className="k-cells"><button className="k-cell" aria-pressed="true"><Piece part="3001" color={19} />Brick 2 x 4</button><button className="k-cell"><Piece part="3003" color={4} />Brick 2 x 2</button><button className="k-cell"><Piece part="2456" color={29} />Not on the sheet</button></div>
          <div className="k-row k-wrap"><span className="k-tag">Not yet</span><span className="k-tag good">Yes</span><span className="k-tag warn">Fair</span><span className="k-tag bad">No</span></div>
          <p className="k-note">A note</p><p className="k-note good">In the box</p><p className="k-note warn">Practice order</p><p className="k-note bad">Something is wrong</p></Box>
        <Box title="Modal"><div className="k-row"><Button onClick={() => setModal('plain')}>Open a dialog</Button><Button onClick={() => setModal('confirm')}>Ask first</Button></div></Box>
      </div>
      <h2 className="k-h3" style={{ margin: '48px 0 12px' }}>Stage</h2>
      <div style={{ position: 'relative', height: 640, overflow: 'hidden', borderRadius: 10, background: 'linear-gradient(var(--peri-50) 0 43%,var(--peri-300) 43%)' }}><Stage placements={buildIdea(IDEAS[0]).placements} step={step} frame={{ cx: 0.5, cy: 0.47, fill: 0.8 }} label="Fox food truck" /></div>
      <h2 className="k-h3" style={{ margin: '48px 0 12px' }}>Drawers</h2>
      <div className="k-lip" />
      <DrawerFronts open={open} onToggle={(id) => setOpen(open === id ? null : id)} fronts={[{ id: 'steps', title: 'Steps', note: '26, one at a time' }, { id: 'pieces', title: 'Pieces', note: '102 in 24 kinds' }, { id: 'price', title: 'Get it', note: 'Full kit $59.99' }, { id: 'tweak', title: 'Tweak', note: 'Bricks, size, finish' }]} />
      {open && <Drawer id={open} label={open} height="150px" onClose={() => setOpen(null)}><p style={{ padding: 24 }}>Drawers push the bench up. The build shrinks to stay in view and nothing covers it.</p></Drawer>}
      {modal === 'plain' && <Modal labelledBy="ui-modal" onClose={() => setModal(null)}><h2 id="ui-modal" className="k-h">A dialog</h2><p style={{ margin: '10px 0 20px' }}>Tab stays inside. Escape closes.</p><Button tone="go" onClick={() => setModal(null)}>Done</Button></Modal>}
      {modal === 'confirm' && <Confirm title="Empty the whole box?" text="This cannot be undone." action="Empty it" onYes={() => setModal(null)} onNo={() => setModal(null)} />}
    </main>
  );
}
