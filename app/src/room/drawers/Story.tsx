import type { DesignResult } from '../../engine/generate';
import type { DesignIntent } from '../../engine/types';
import { designedBy, specialParts } from '../../lib/facts';
import { cm, cmH } from '../../lib/util';
import type { ChatMessage, Project } from '../../state/store';
import { OptionGroup } from '../../ui';

const BUBBLE = { warn: 'var(--warn-bg)', error: 'var(--bad-bg)', info: 'var(--paper)' };
const summary = { cursor: 'pointer', padding: '8px 0', fontWeight: 600 };

export default function Story({ result, project, onRestore }: { result: DesignResult; project: Project; onRestore: (i: DesignIntent) => void }) {
  const v = result.validation, { script, mode } = result.intent, plan = script.plan;
  const joined = v.connected && !v.floatingCount && v.componentCount <= 1;
  const checks: [string, string, string][] = [
    ['No pieces overlap', ...(v.geometryVerified ? ['Yes', 'good'] : ['No', 'bad']) as [string, string]],
    ['Every piece connects', ...(joined ? ['Yes', 'good'] : ['No', 'bad']) as [string, string]],
    mode === 'market' ? ['Your bricks are enough', 'Not needed', ''] : mode === 'hybrid' ? ['Uses only bricks you really have', ...(v.inventoryVerified ? ['Yes', 'good'] : ['No', 'bad']) as [string, string]]
      : ['Your bricks are enough', ...(v.inventoryVerified && !result.quotes.missing.pieces ? ['Yes', 'good'] : ['No', 'bad']) as [string, string]],
    ['Stands up on its own (estimate)', ...({ good: ['Yes', 'good'], fair: ['Fair', 'warn'], poor: ['Wobbly', 'bad'] }[v.stabilityEstimate]) as [string, string]],
    ['Built by hand', 'Not yet', ''],
  ];
  const by = designedBy(project), special = specialParts(result);
  const parts = [...new Set(script.ops.map((o) => o.label).filter(Boolean))].slice(0, 24).join(', ');
  // the newest reply's own notes are part of the one list below, so nothing is explained twice
  const latest = [...project.chat].reverse().find((c) => c.bullets?.length || c.details?.length) as ChatMessage | undefined;
  const how = [...new Set([
    ...(by ? [`Designed by ${by}.`] : []), ...(latest?.details ?? []), ...result.messages,
    ...(plan?.definingFeatures.length ? [`What matters most: ${plan.definingFeatures.join('; ')}.`] : []),
    ...(plan?.focalPoint ? [`Look here first: ${plan.focalPoint}`] : []), ...(plan?.scale ? [`Scale: ${plan.scale}`] : []), ...(plan?.palette.length ? [`Colors: ${plan.palette.join('; ')}`] : []),
    ...(special ? [`Special pieces: ${special}.`] : []), `Made in ${script.ops.length} building moves${parts ? `: ${parts}` : ''}.`,
  ])];
  const versions = project.versions.map((ver, i) => ({ id: ver.id, left: <b className="k-num" style={{ fontSize: 20 }}>{i + 1}</b>, title: <span className="k-sm">{ver.summary}</span>, right: <span className="k-sm k-mut">{ver.pieces ?? ''}</span> })).reverse();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', gap: '24px 48px', padding: '22px clamp(14px,3vw,40px) 26px' }}>
      <div>
        <h2 className="k-h3" style={{ marginBottom: 12 }}>You and Kitmi</h2>
        <div style={{ display: 'grid', gap: 10 }} aria-live="polite" data-testid="chat">{project.chat.map((c) => (
          <div key={c.id} data-role={c.role} style={{ padding: '12px 14px', borderRadius: 6, overflowWrap: 'anywhere', ...(c.role === 'user' ? { background: 'var(--peri-100)', marginLeft: 32 } : { background: BUBBLE[c.tone ?? 'info'], marginRight: 32 }) }}>
            <p>{c.text}</p>
            {c !== latest && !!(c.bullets?.length || c.details?.length) && (
              <details className="k-sm"><summary style={summary}>How this version was built</summary><ul style={{ display: 'grid', gap: 6 }}>{[...(c.bullets ?? []), ...(c.details ?? [])].map((b, i) => <li key={i}>{b}</li>)}</ul></details>
            )}
          </div>))}</div>
        <details className="k-sm" style={{ marginTop: 10 }} data-testid="design-plan"><summary style={summary}>How it was built and checked</summary><ul style={{ display: 'grid', gap: 6 }}>{how.map((h, i) => <li key={i}>{h}</li>)}</ul></details>
      </div>
      <div>
        <h2 className="k-h3" style={{ marginBottom: 12 }}>Checks</h2>
        <ul style={{ display: 'grid', gap: 8 }}>{checks.map(([label, answer, tone]) => <li key={label} className="k-row"><span className={`k-tag ${tone}`} style={{ flex: 'none' }}>{answer}</span><span className="k-sm">{label}</span></li>)}</ul>
        {v.issues.length > 0 && <ul className="k-sm" style={{ display: 'grid', gap: 4, marginTop: 12 }}>{v.issues.slice(0, 6).map((x, i) => <li key={i} className={x.level === 'error' ? '' : 'k-mut'}>{x.message}</li>)}</ul>}
        <p className="k-sm k-mut" style={{ marginTop: 12 }}>Stands on {result.dims.w} × {result.dims.d} studs, {cm(result.dims.w)} × {cm(result.dims.d)} cm. {cmH(result.dims.hUnits)} cm tall.</p>
      </div>
      <div>
        <h2 className="k-h3" style={{ marginBottom: 12 }}>Versions</h2>
        <OptionGroup manual label="Versions" gap={3} value={project.versions[project.versions.length - 1].id} options={versions} itemStyle={{ padding: '10px 14px', borderRadius: 3, transform: 'none' }}
          onChange={(id) => { const ver = project.versions.find((x) => x.id === id); if (ver && ver !== project.versions[project.versions.length - 1]) onRestore(ver.intent); }} />
        {project.versions.length > 1 && <p className="k-sm k-mut" style={{ marginTop: 10 }}>Choosing one brings it back as a new version. Nothing is lost.</p>}
      </div>
    </div>
  );
}
