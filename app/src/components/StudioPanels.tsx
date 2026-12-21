import { useMemo, useState } from 'react';
import type { DesignResult } from '../engine/generate';
import type { DesignIntent, InventoryMode, Subject, SubjectType } from '../engine/types';
import { COLORS, colorName, partName, PART_BY_ID } from '../engine/catalog';
import { colorHex, SUPPLIERS } from '../engine/pricing';
import { exportBrickLinkXml, exportCsv } from '../engine/inventory';
import { RECIPES, RECIPE_BY_TYPE } from '../engine/templates';
import { describeSubject } from '../engine/parser';
import { cm, cmH, download, money } from '../lib/util';
import { useStore, type Project } from '../state/store';
import { go } from '../App';
import { renderStepImages } from './stepImages';

export function MiniBrick({ part, color }: { part: string; color: number }) {
  const def = PART_BY_ID[part];
  const w = def ? Math.min(40, 8 + Math.max(def.w, def.d) * 4) : 20;
  const slope = def?.kind === 'slope';
  const tile = def?.kind === 'tile';
  return <span className="mini-brick" title={`${partName(part)} — ${colorName(color)}`} style={{ width: w, background: colorHex(color), clipPath: slope ? 'polygon(0 0, 45% 0, 100% 100%, 0 100%)' : tile ? 'inset(62% 0 0 0)' : undefined }} />;
}

const MODE_LABEL: Record<InventoryMode, string> = { market: 'Complete kit', hybrid: 'My bricks + missing', owned: 'Only my bricks' };

// ------------------------------------------------------------------ overview
export function OverviewPanel({ result, project, onApply, onRestore, onMode }: {
  result: DesignResult; project: Project; onApply: (i: DesignIntent, label: string) => void; onRestore: (i: DesignIntent) => void; onMode: (m: InventoryMode) => void;
}) {
  const { state } = useStore();
  const r = result;
  const v = r.validation;
  const owned = r.placements.filter((p) => p.source === 'owned').length;
  const statusTag = r.status === 'ok' ? <span className="tag ok">All constraints met</span> : r.status === 'adjusted' ? <span className="tag warn">Adjusted to fit</span> : <span className="tag bad">Constraint not met</span>;
  const invPieces = state.inventory.sets.reduce((a, s) => a + s.lines.reduce((b, l) => b + l.qty, 0) * s.copies, 0) + state.inventory.loose.reduce((a, l) => a + l.qty, 0);
  return (
    <>
      <div className="row wrap">{statusTag}<span className="tag">{MODE_LABEL[r.intent.mode]}</span>{r.intent.budget !== undefined && <span className="tag info">Budget ${r.intent.budget}{r.intent.budgetScope === 'additional' ? ' (additional)' : ''}</span>}</div>
      {r.messages.length > 0 && (
        <div className={`callout ${r.status === 'infeasible' ? 'bad' : r.status === 'adjusted' ? 'warn' : 'info'}`}>
          <ul style={{ margin: 0, paddingLeft: 18 }}>{r.messages.map((m, i) => <li key={i}>{m}</li>)}</ul>
        </div>
      )}
      {r.alternatives.length > 0 && (
        <div className="card panel" style={{ padding: 12 }}>
          <div className="subhead">Alternatives</div>
          {r.alternatives.map((a, i) => (
            <div key={i} className="row" style={{ alignItems: 'flex-start' }}>
              <div className="grow small"><b>{a.label}</b><div className="muted">{a.detail}</div></div>
              {a.intent && <button className="btn btn-sm" onClick={() => onApply(a.intent!, a.label)}>Apply</button>}
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="subhead" style={{ marginBottom: 6 }}>Build source</div>
        <div className="seg" role="radiogroup" aria-label="Inventory mode">
          {(['market', 'hybrid', 'owned'] as InventoryMode[]).map((m) => <button key={m} className={r.intent.mode === m ? 'on' : ''} onClick={() => onMode(m)} aria-pressed={r.intent.mode === m}>{MODE_LABEL[m]}</button>)}
        </div>
        <div className="small muted" style={{ marginTop: 6 }}>Your inventory: {invPieces} pieces. <a href="#/inventory">Manage bricks</a></div>
      </div>

      <div className="card panel" style={{ padding: 14 }}>
        <div className="row"><div className="grow"><div className="subhead">{r.intent.mode === 'market' ? 'Complete kit (estimate)' : 'Missing-parts order (estimate)'}</div>
          <div className="price-big">{r.intent.mode === 'market' ? money(r.quotes.kit.price) : r.quotes.missing.pieces ? money(r.quotes.missing.price) : '$0.00'}</div></div></div>
        <div className="kv">
          <span className="k">Total pieces</span><span className="v">{r.placements.length}</span>
          <span className="k">Pieces you own (allocated)</span><span className="v">{owned}</span>
          <span className="k">Pieces missing</span><span className="v">{r.placements.length - owned}</span>
          <span className="k">Additional parts cost</span><span className="v">{money(r.quotes.missing.partsCost)}</span>
          <span className="k">Complete-kit price</span><span className="v">{money(r.quotes.kit.price)}</span>
          <span className="k">Value of your bricks used</span><span className="v">{money(r.ownedValue)}</span>
          {r.intent.mode !== 'market' && <><span className="k">Saving vs complete kit</span><span className="v">{money(Math.max(0, r.quotes.kit.price - (r.quotes.missing.pieces ? r.quotes.missing.price : 0)))}</span></>}
          <span className="k">Digital instructions only</span><span className="v">{money(r.quotes.digital.price)}</span>
        </div>
        <div className="tiny muted">Estimates from the configurable cost model ({SUPPLIERS[state.pricing.supplier].label}). Not live supplier quotes. <a href="#/about">How pricing works</a></div>
      </div>

      <div>
        <div className="subhead" style={{ marginBottom: 6 }}>Checks</div>
        <div className="badges">
          <span className={`tag ${v.geometryVerified ? 'ok' : 'bad'}`}>{v.geometryVerified ? '✓' : '✗'} Geometry verified</span>
          <span className={`tag ${r.intent.mode === 'market' ? '' : v.inventoryVerified ? 'ok' : 'bad'}`}>{r.intent.mode === 'market' ? '– Inventory n/a' : v.inventoryVerified ? '✓ Inventory verified' : '✗ Inventory exceeded'}</span>
          <span className={`tag ${v.floatingCount ? 'bad' : v.connected ? 'ok' : 'warn'}`}>{v.floatingCount ? '✗' : v.connected ? '✓' : '!'} Connectivity checked</span>
          <span className={`tag ${v.stabilityEstimate === 'good' ? 'ok' : v.stabilityEstimate === 'fair' ? 'warn' : 'bad'}`}>Stability (estimate): {v.stabilityEstimate}</span>
          <span className="tag">Physical build: not yet tested</span>
        </div>
        {v.issues.length > 0 && <ul className="small" style={{ margin: '8px 0 0', paddingLeft: 18 }}>{v.issues.slice(0, 6).map((i, k) => <li key={k} className={i.level === 'error' ? '' : 'muted'}>{i.message}</li>)}</ul>}
      </div>

      <div className="kv small">
        <span className="k">Footprint</span><span className="v">{r.dims.w} × {r.dims.d} studs ({cm(r.dims.w)} × {cm(r.dims.d)} cm)</span>
        <span className="k">Height</span><span className="v">{cmH(r.dims.hUnits)} cm ({r.dims.hUnits.toFixed(1).replace(/\.0$/, '')} brick heights)</span>
        <span className="k">Unique part/colour lots</span><span className="v">{r.bom.length}</span>
      </div>

      <div>
        <div className="subhead" style={{ marginBottom: 6 }}>Design interpretation</div>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          {r.intent.subjects.map((s) => <li key={s.id}>{describeSubject(s)}{s.relation ? ` — ${s.relation === 'on' ? 'mounted on top' : `placed ${s.relation}`}` : ''}</li>)}
        </ul>
      </div>

      <div>
        <div className="subhead" style={{ marginBottom: 6 }}>Version history ({project.versions.length})</div>
        <div style={{ display: 'grid', gap: 4 }}>
          {[...project.versions].reverse().slice(0, 8).map((ver, i) => (
            <div key={ver.id} className="row small">
              <span className="grow" title={ver.summary}>{i === 0 ? <b>Current</b> : `v${project.versions.length - i}`} · {ver.summary.slice(0, 40)}{ver.summary.length > 40 ? '…' : ''}</span>
              {ver.pieces !== undefined && <span className="muted">{ver.pieces} pcs</span>}
              {i > 0 && <button className="btn btn-sm btn-ghost" onClick={() => onRestore(ver.intent)}>Restore</button>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ parts
export function PartsPanel({ result, missingOnly, setMissingOnly, projectName }: { result: DesignResult; missingOnly: boolean; setMissingOnly: (b: boolean) => void; projectName: string }) {
  const [q, setQ] = useState('');
  const lines = result.bom.filter((l) => (!missingOnly || l.missing > 0) && (!q || `${partName(l.part)} ${l.part} ${colorName(l.color)}`.toLowerCase().includes(q.toLowerCase())));
  const slug = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
  const totalQty = lines.reduce((a, l) => a + l.qty, 0);
  return (
    <>
      <div className="row wrap">
        <div className="seg">
          <button className={!missingOnly ? 'on' : ''} onClick={() => setMissingOnly(false)}>All parts</button>
          <button className={missingOnly ? 'on' : ''} onClick={() => setMissingOnly(true)}>Missing only</button>
        </div>
        <input className="input grow" style={{ minWidth: 120 }} placeholder="Search parts" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search parts" />
      </div>
      <div className="scroll-table" style={{ maxHeight: 'none' }}>
        <table className="data">
          <thead><tr><th>Part</th><th className="num">Qty</th><th className="num">Own</th><th className="num">Miss</th><th className="num">Unit</th><th className="num">Subtotal</th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={`${l.part}|${l.color}`} className={l.missing ? 'missing' : ''}>
                <td><div className="row" style={{ gap: 6 }}><MiniBrick part={l.part} color={l.color} /><div><div>{partName(l.part)}</div><div className="tiny muted">{colorName(l.color)} · <span className="mono">{l.part}</span></div></div></div></td>
                <td className="num">{l.qty}</td><td className="num">{l.owned}</td><td className="num">{l.missing}</td>
                <td className="num">{money(l.unitPrice)}</td><td className="num">{money(missingOnly ? l.missingSubtotal : l.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="kv small">
        <span className="k">Pieces listed</span><span className="v">{totalQty}</span>
        <span className="k">Parts subtotal (full kit)</span><span className="v">{money(result.quotes.kit.partsCost)}</span>
        <span className="k">Parts subtotal (missing only)</span><span className="v">{money(result.quotes.missing.partsCost)}</span>
      </div>
      <div className="row wrap">
        <button className="btn btn-sm" onClick={() => download(`${slug}-parts.csv`, exportCsv(result.bom.map((l) => ({ part: l.part, color: l.color, qty: l.qty }))), 'text/csv')}>Export CSV (all)</button>
        <button className="btn btn-sm" onClick={() => download(`${slug}-missing.csv`, exportCsv(result.bom.filter((l) => l.missing).map((l) => ({ part: l.part, color: l.color, qty: l.missing }))), 'text/csv')}>Export CSV (missing)</button>
        <button className="btn btn-sm" onClick={() => download(`${slug}-wanted-list.xml`, exportBrickLinkXml(result.bom.filter((l) => l.missing).map((l) => ({ part: l.part, color: l.color, qty: l.missing }))), 'application/xml')}>Wanted-list XML (missing)</button>
      </div>
      <div className="tiny muted">Part numbers are standard design IDs (e.g. 3001 = Brick 2×4) with LDraw colour codes; wanted-list XML uses BrickLink colour IDs — verify colour availability before ordering. Unit prices are configurable sample estimates, not live quotes.</div>
    </>
  );
}

// ------------------------------------------------------------------ instructions
export function InstructionsPanel({ result, step, setStep, projectName }: { result: DesignResult; step: number; setStep: (n: number | null) => void; projectName: string }) {
  const s = result.steps[step - 1];
  const byUid = useMemo(() => new Map(result.placements.map((p) => [p.uid, p])), [result]);
  const agg = (uids: string[]) => {
    const m = new Map<string, { part: string; color: number; qty: number }>();
    for (const u of uids) { const p = byUid.get(u)!; const k = `${p.part}|${p.color}`; const e = m.get(k) ?? { part: p.part, color: p.color, qty: 0 }; e.qty++; m.set(k, e); }
    return [...m.values()].sort((a, b) => b.qty - a.qty);
  };
  if (!s) return <div className="muted">No steps.</div>;
  return (
    <>
      <div className="row">
        <button className="btn" onClick={() => setStep(Math.max(1, step - 1))} disabled={step <= 1}>‹ Prev</button>
        <div className="grow" style={{ textAlign: 'center' }}><div className="subhead">Step</div><div className="price-big" style={{ fontSize: 26 }}>{step} <span className="muted" style={{ fontSize: 16 }}>/ {result.steps.length}</span></div></div>
        <button className="btn btn-primary" onClick={() => setStep(Math.min(result.steps.length, step + 1))} disabled={step >= result.steps.length}>Next ›</button>
      </div>
      <input type="range" min={1} max={result.steps.length} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Step" style={{ width: '100%', accentColor: '#1e1d1b' }} />
      <div className="card panel" style={{ padding: 12 }}>
        <div className="subhead">Add these pieces (layer {s.layer + 1}) — outlined in the 3D view</div>
        <div className="step-list">
          {agg(s.uids).map((a) => <div key={`${a.part}|${a.color}`} className="step-part"><MiniBrick part={a.part} color={a.color} /><b>{a.qty}×</b> {partName(a.part)} <span className="muted">{colorName(a.color)}</span></div>)}
        </div>
      </div>
      <div className="small muted">Steps are ordered bottom-up from the stored model so every brick lands on (or hangs from) bricks already placed. Earlier steps are shown lightened.</div>
      <div className="row wrap">
        <button className="btn btn-sm" onClick={() => setStep(result.steps.length)}>Completed model</button>
        <button className="btn btn-sm" onClick={() => printInstructions(result, projectName)}>Printable instructions</button>
      </div>
    </>
  );
}

async function printInstructions(result: DesignResult, name: string) {
  // open the window inside the click (popup blockers), then fill it once the step pictures are rendered
  const w = window.open('', '_blank');
  if (!w) return;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  w.document.write(`<!doctype html><title>${esc(name)} — instructions</title><p style="font:15px system-ui;margin:32px">Drawing ${result.steps.length} step pictures…</p>`);
  const imgs = await renderStepImages(result.placements, result.steps.length);
  const byUid = new Map(result.placements.map((p) => [p.uid, p]));
  const sw = (c: number) => `<span class="sw" style="background:${colorHex(c)}"></span>`;
  const steps = result.steps.map((s) => {
    const m = new Map<string, { n: number; color: number; label: string }>();
    for (const u of s.uids) {
      const p = byUid.get(u)!;
      const k = `${p.part}|${p.color}`;
      const e = m.get(k) ?? { n: 0, color: p.color, label: `${partName(p.part)} · ${colorName(p.color)}` };
      e.n++; m.set(k, e);
    }
    const list = [...m.values()].map((e) => `<li>${sw(e.color)}<b>${e.n}×</b> ${esc(e.label)}</li>`).join('');
    const img = imgs?.[s.n - 1] ? `<img src="${imgs[s.n - 1]}" alt="Step ${s.n}">` : '';
    return `<section class="step"><h3>Step ${s.n}</h3>${img}<ul>${list}</ul></section>`;
  }).join('');
  const bom = result.bom.map((l) => `<tr><td>${sw(l.color)}${esc(partName(l.part))}</td><td>${l.part}</td><td>${esc(colorName(l.color))}</td><td>${l.qty}</td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(name)} — instructions</title><style>
body{font:13px system-ui,sans-serif;margin:24px;color:#1b1b1b}h1{font-size:22px;margin:0 0 4px}.muted{color:#666}
table{border-collapse:collapse;width:100%;margin:8px 0 24px}td,th{border:1px solid #ddd;padding:4px 6px;text-align:left}
.sw{display:inline-block;width:12px;height:12px;border:1px solid #0003;border-radius:2px;margin-right:6px;vertical-align:-1px}
.steps{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.step{border:1px solid #ddd;border-radius:8px;padding:10px;break-inside:avoid}.step h3{margin:0 0 6px;font-size:15px}
.step img{width:100%;height:auto;display:block;border-radius:4px}.step ul{list-style:none;padding:0;margin:8px 0 0}.step li{margin:2px 0}
.bar{display:flex;gap:8px;align-items:center;margin:12px 0 18px}button{font:inherit;padding:6px 12px;border-radius:6px;border:1px solid #bbb;background:#fff;cursor:pointer}
@media print{.bar{display:none}body{margin:10mm}}
</style></head><body>
<h1>${esc(name)}</h1><div class="muted">${result.placements.length} pieces · ${result.steps.length} steps · ${result.dims.w}×${result.dims.d} studs. Generated by the Kitwright prototype. Not physically test-built.</div>
<div class="bar"><button onclick="window.print()">Print or save as PDF</button>${imgs ? '' : '<span class="muted">Step pictures need WebGL; showing parts lists only.</span>'}</div>
<h2>Parts list</h2><table><tr><th>Part</th><th>ID</th><th>Colour</th><th>Qty</th></tr>${bom}</table>
<h2>Steps</h2><div class="steps">${steps}</div></body></html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

// ------------------------------------------------------------------ customize
export function CustomizePanel({ intent, onChange }: { intent: DesignIntent; onChange: (i: DesignIntent, label: string) => void }) {
  const { state, dispatch } = useStore();
  const [si, setSi] = useState(0);
  const s: Subject | undefined = intent.subjects[si] ?? intent.subjects[0];
  if (!s) return null;
  const r = RECIPE_BY_TYPE[s.type];
  const patchSubject = (patch: Partial<Subject>, label: string) => {
    const next: DesignIntent = JSON.parse(JSON.stringify(intent));
    Object.assign(next.subjects[si], patch);
    onChange(next, label);
  };
  return (
    <>
      {intent.subjects.length > 1 && (
        <div className="seg">{intent.subjects.map((x, i) => <button key={x.id} className={i === si ? 'on' : ''} onClick={() => setSi(i)}>{x.label}</button>)}</div>
      )}
      <label className="field">Subject
        <select className="select" value={s.type} onChange={(e) => patchSubject({ type: e.target.value as SubjectType, label: RECIPE_BY_TYPE[e.target.value as SubjectType].label, params: {}, features: {}, colors: {} }, `Subject changed to ${e.target.value}.`)}>
          {RECIPES.map((x) => <option key={x.type} value={x.type}>{x.label}</option>)}
        </select>
      </label>
      {s.type === 'sign' && (
        <label className="field">Text (up to 10 characters)
          <input className="input" defaultValue={s.text} maxLength={10} onBlur={(e) => e.target.value !== s.text && patchSubject({ text: e.target.value.toUpperCase() }, `Text set to "${e.target.value.toUpperCase()}".`)} />
        </label>
      )}
      <div className="slider-row"><span>Overall size</span><input type="range" min={0.5} max={2} step={0.05} value={s.scale} onChange={(e) => patchSubject({ scale: Number(e.target.value) }, `Size set to ${Math.round(Number(e.target.value) * 100)}%.`)} /><span className="mono">{Math.round(s.scale * 100)}%</span></div>
      {Object.entries(r.paramRanges).map(([k, [lo, hi]]) => lo === hi ? null : (
        <div key={k} className="slider-row"><span>{k.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
          <input type="range" min={lo} max={hi} step={1} value={s.params[k] ?? r.params[k]} onChange={(e) => patchSubject({ params: { ...s.params, [k]: Number(e.target.value) } }, `${k} set to ${e.target.value}.`)} />
          <span className="mono">{s.params[k] ?? r.params[k]}</span></div>
      ))}
      {Object.keys(r.features).length > 0 && (
        <div><div className="subhead" style={{ marginBottom: 6 }}>Features</div>
          <div className="row wrap">{Object.keys(r.features).map((f) => {
            const on = s.features[f] ?? r.features[f];
            return <label key={f} className="toggle"><input type="checkbox" checked={on} onChange={() => patchSubject({ features: { ...s.features, [f]: !on } }, `${on ? 'Removed' : 'Added'} ${f}.`)} />{f}</label>;
          })}</div></div>
      )}
      <div><div className="subhead" style={{ marginBottom: 6 }}>Colours</div>
        {Object.keys(r.colors).map((role) => {
          const cur = s.colors[role] ?? r.colors[role];
          return (
            <div key={role} style={{ marginBottom: 8 }}>
              <div className="small" style={{ marginBottom: 3 }}>{role} — <span className="muted">{colorName(cur)}</span></div>
              <div className="color-grid">{COLORS.map((c) => <button key={c.id} className={`color-dot ${c.id === cur ? 'on' : ''}`} style={{ background: c.hex }} title={c.name} aria-label={`${role}: ${c.name}`} onClick={() => patchSubject({ colors: { ...s.colors, [role]: c.id } }, `${role} colour → ${c.name}.`)} />)}</div>
            </div>
          );
        })}
      </div>
      <div className="card panel" style={{ padding: 12 }}>
        <div className="subhead">Constraints</div>
        <label className="field">Budget (USD, blank = none)
          <input className="input" type="number" min={1} defaultValue={intent.budget ?? ''} onBlur={(e) => { const v = e.target.value ? Number(e.target.value) : undefined; if (v !== intent.budget) onChange({ ...intent, budget: v && v > 0 ? v : undefined }, v ? `Budget set to $${v}.` : 'Budget removed.'); }} />
        </label>
        <label className="toggle"><input type="checkbox" checked={!!intent.smoothTops} onChange={() => onChange({ ...intent, smoothTops: !intent.smoothTops }, `Smooth tiled tops ${intent.smoothTops ? 'removed' : 'added'}.`)} />Smooth tiled tops (caps exposed studs with flat tiles; more pieces)</label>
        <label className="toggle"><input type="checkbox" checked={intent.allowColorSubstitution} onChange={() => onChange({ ...intent, allowColorSubstitution: !intent.allowColorSubstitution }, `Colour substitutions ${intent.allowColorSubstitution ? 'disabled' : 'allowed'}.`)} />Allow colour substitutions from my bricks (always listed)</label>
        <label className="field">Material / supplier profile (pricing)
          <select className="select" value={state.pricing.supplier} onChange={(e) => dispatch({ type: 'setPricing', pricing: { ...state.pricing, supplier: e.target.value as keyof typeof SUPPLIERS } })}>
            {Object.entries(SUPPLIERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <div className="tiny muted">{SUPPLIERS[state.pricing.supplier].note}</div>
        <button className="btn btn-sm" onClick={() => go('about')}>Edit cost assumptions</button>
      </div>
    </>
  );
}
