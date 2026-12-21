import { useStore } from '../state/store';
import { go } from '../App';
import { money } from '../lib/util';

export default function ProjectsPage() {
  const { state, dispatch } = useStore();
  const open = (id: string) => { dispatch({ type: 'open', id }); go('studio'); };
  return (
    <main className="page">
      <div className="page-head"><h1 className="grow">Projects</h1><button className="btn btn-primary" onClick={() => { dispatch({ type: 'open', id: null }); go('studio'); }}>New design</button></div>
      <p className="muted" style={{ margin: 0 }}>Saved in this browser (localStorage). Each conversational change creates a version you can restore.</p>
      <section className="card">
        {state.projects.length === 0 && <div className="panel muted">No saved designs yet.</div>}
        {state.projects.map((p) => {
          const last = p.versions[p.versions.length - 1];
          return (
            <div key={p.id} className="project-row">
              <div>
                <input className="input" style={{ border: 0, padding: 0, fontWeight: 600, background: 'transparent' }} defaultValue={p.name} aria-label="Project name"
                  onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && dispatch({ type: 'updateProject', id: p.id, patch: { name: e.target.value.trim() } })} />
                <div className="small muted">{p.versions.length} version{p.versions.length === 1 ? '' : 's'} · updated {new Date(p.updated).toLocaleString()}{last?.pieces ? ` · ${last.pieces} pieces` : ''}{last?.price ? ` · kit ≈ ${money(last.price)}` : ''}</div>
              </div>
              <button className="btn btn-sm" onClick={() => open(p.id)}>Open</button>
              <button className="btn btn-sm btn-ghost" onClick={() => dispatch({ type: 'deleteProject', id: p.id })}>Delete</button>
              <span />
            </div>
          );
        })}
      </section>
      {state.orders.length > 0 && (
        <section className="card panel">
          <h2>Simulated orders</h2>
          <table className="data"><thead><tr><th>Order</th><th>Product</th><th className="num">Pieces</th><th className="num">Total</th><th>When</th></tr></thead>
            <tbody>{state.orders.map((o) => <tr key={o.id}><td className="mono">{o.id}</td><td>{o.product}</td><td className="num">{o.pieces}</td><td className="num">{money(o.total)}</td><td>{new Date(o.at).toLocaleString()}</td></tr>)}</tbody></table>
          <div className="tiny muted">Simulated only — nothing was charged or transmitted.</div>
        </section>
      )}
    </main>
  );
}
