import { useEffect, useRef, useState } from 'react';
import { generateDesign } from '../engine/generate';
import { viewOf } from '../engine/view';
import { PRODUCT_NAME } from '../lib/facts';
import { displayName } from '../lib/names';
import { forgetPictures, versionPicture } from '../lib/pictures';
import { go } from '../lib/route';
import { money } from '../lib/util';
import { latestIntent, useStore, type Project } from '../state/store';
import { stopWork, useWork } from '../state/useDesigner';
import { BusyMark, Button, Confirm, Mark, Tray } from '../ui';

export default function ShelfPage() {
  const { state: { projects, orders }, dispatch } = useStore();
  const work = useWork();
  const [tidy, setTidy] = useState(false);
  const [goner, setGoner] = useState<Project | null>(null);
  const side = 'clamp(14px,4vw,64px)';
  return (
    <main style={{ padding: '26px 0 90px' }}>
      <div className="k-row k-wrap" style={{ padding: `0 ${side}`, alignItems: 'flex-end', gap: '14px 24px' }}>
        <div className="k-grow" style={{ minWidth: 240 }}><h1 className="k-d2">Your shelf</h1><p style={{ marginTop: 8, fontSize: 19 }}>{projects.length ? `${projects.length} ${projects.length === 1 ? 'build' : 'builds'}, saved on this computer` : 'No builds yet'}</p></div>
        {projects.length > 0 && <button type="button" className="k-link" aria-pressed={tidy} onClick={() => setTidy(!tidy)}>{tidy ? 'Done' : 'Rename or delete'}</button>}
        <Button tone="go" size="lg" onClick={() => go('')}>New build</Button>
      </div>
      {!projects.length ? (
        <div style={{ paddingTop: 60 }}>
          <div style={{ display: 'grid', justifyItems: 'center', padding: '60px 20px 0' }}><div style={{ marginBottom: -12 }}><Mark shape="fox" size={150} /></div></div>
          <div className="k-plank" />
          <div style={{ textAlign: 'center', padding: '28px 20px' }}><h2 className="k-h">Kit is keeping your place</h2><p style={{ marginTop: 8 }}>Everything you design lands here by itself.</p></div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,400px),1fr))', gap: '48px 0', marginTop: 34 }}>
          {projects.map((p) => {
            const open = () => { dispatch({ type: 'open', id: p.id }); go('studio'); };
            const last = p.versions[p.versions.length - 1];
            const doing = work?.projectId !== p.id ? null : work.change ? 'Being changed now' : 'Being built now';
            return (
              <div key={p.id} data-testid="project" style={{ display: 'flex', flexDirection: 'column' }}>
                <button type="button" className="k-stand" aria-label={`Open ${displayName(p)}${doing ? `, ${doing.toLowerCase()}` : ''}`} style={{ padding: '0 24px', height: 300 }} onClick={open}>{doing && !last ? <BusyMark size={150} className="k-onplank" /> : <Snapshot project={p} />}</button>
                <div className="k-plank" />
                <div style={{ padding: '14px 24px 0' }}>
                  {tidy ? (
                    <div className="k-row"><Tray className="k-grow"><input className="k-in" defaultValue={displayName(p)} aria-label={`Name of ${displayName(p)}`} maxLength={80}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                      onBlur={(e) => { const name = e.target.value.trim(); if (!name) e.target.value = displayName(p); else if (name !== displayName(p)) dispatch({ type: 'updateProject', id: p.id, patch: { name } }); }} /></Tray>
                      <Button tone="bad" aria-label={`Delete ${displayName(p)}`} onClick={() => setGoner(p)}>Delete</Button></div>
                  ) : (
                    // the name and badge open it too, for a mouse; the picture above is the labelled button
                    <div className="k-row k-wrap" style={{ alignItems: 'flex-start', gap: '10px 16px', cursor: 'pointer' }} onClick={open}><div className="k-grow" style={{ minWidth: 150 }}><h2 className="k-h3" style={{ overflowWrap: 'anywhere' }}>{displayName(p)}</h2><p className="k-sm k-mut" title={`Changed ${new Date(p.updated).toLocaleString()}`}>{last ? `${last.pieces ? `${last.pieces} pieces, ` : ''}${p.versions.length} ${p.versions.length === 1 ? 'version' : 'versions'}` : doing ? 'Open it to watch' : 'Not designed yet'}</p></div>
                      {doing && <span className="k-working" data-testid="working"><BusyMark size={30} />{doing}</span>}{!doing && p.pending && <span className="k-working" data-testid="waiting">Change waiting for you</span>}</div>
                  )}
                </div>
              </div>);
          })}
        </div>
      )}
      {orders.length > 0 && (
        <section style={{ padding: `56px ${side} 0` }}>
          <h2 className="k-h">Practice orders</h2><p className="k-sm k-mut">Simulated. Nothing was charged or sent.</p>
          <div style={{ overflowX: 'auto', marginTop: 10 }} tabIndex={0} role="region" aria-label="Practice orders">
            <table className="k-table" style={{ maxWidth: 760 }}>
              <thead className="k-sr"><tr><th>Order</th><th>What</th><th>Pieces</th><th>Total</th><th className="k-hide-s">Placed</th></tr></thead>
              <tbody>{orders.map((o) => <tr key={o.id}><td><b>{o.id}</b></td><td>{PRODUCT_NAME[o.product] ?? o.product}</td><td className="r">{o.pieces ? `${o.pieces} pieces` : ''}</td><td className="r"><b>{money(o.total)}</b></td><td className="r k-mut k-hide-s">{new Date(o.at).toLocaleDateString()}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
      {goner && <Confirm title={`Delete ${displayName(goner)}?`} text="The design and all its versions go away for good." action="Delete it" onNo={() => setGoner(null)} onYes={() => { if (work?.projectId === goner.id) stopWork(); forgetPictures([...goner.versions.map((v) => v.id), ...(goner.pending ? [goner.pending.id] : [])]); dispatch({ type: 'deleteProject', id: goner.id }); setGoner(null); }} />}
    </main>
  );
}

/** The build as it stands now, drawn once per version when it first scrolls into view. */
function Snapshot({ project }: { project: Project }) {
  const { state: { inventory, pricing } } = useStore();
  const box = useRef<HTMLSpanElement>(null);
  const [pic, setPic] = useState<{ id: string; url: string } | null>(null);
  const id = project.versions[project.versions.length - 1]?.id;
  const make = useRef(() => ({ placements: [] as ReturnType<typeof generateDesign>['placements'], view: viewOf(null) }));
  useEffect(() => { make.current = () => { const i = latestIntent(project)!; return { placements: generateDesign(i, inventory, pricing).placements, view: viewOf(i.script.plan?.view) }; }; });
  useEffect(() => {
    if (!id || !box.current) return;
    let live = true;
    const io = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      io.disconnect();
      void versionPicture(id, () => make.current()).then((url) => { if (live && url) setPic({ id, url }); });
    }, { rootMargin: '200px' });
    io.observe(box.current);
    return () => { live = false; io.disconnect(); };
  }, [id]);
  return pic && pic.id === id ? <img src={pic.url} alt="" style={{ height: 300 }} /> : <span ref={box} style={{ display: 'grid', placeItems: 'end center', width: '100%', height: 300, opacity: 0.35 }}><Mark shape="house" size={110} /></span>;
}
