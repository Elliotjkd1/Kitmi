import type { ReactNode } from 'react';

export interface DrawerFront<T extends string> { id: T; title: string; note: string }

/** The row of drawer fronts under the bench. One open at a time. */
export function DrawerFronts<T extends string>({ fronts, open, onToggle }: { fronts: DrawerFront<T>[]; open: string | null; onToggle: (id: T) => void }) {
  return (
    <div className="k-drawers" style={{ pointerEvents: 'auto', flex: 'none' }}>
      {fronts.map((d) => (
        <button type="button" key={d.id} className="k-dfront" aria-expanded={open === d.id} aria-controls={open === d.id ? `drawer-${d.id}` : undefined} onClick={() => onToggle(d.id)}>
          <span style={{ minWidth: 0 }}><b>{d.title}</b><i>{d.note}</i></span>
        </button>
      ))}
    </div>
  );
}

export function Drawer({ id, label, height, children }: { id: string; label: string; height: string; children: ReactNode }) {
  // focusable so a keyboard can scroll it
  return <section id={`drawer-${id}`} className="k-open" aria-label={label} tabIndex={0} style={{ ['--dh' as string]: height, pointerEvents: 'auto', flex: 'none' }}>{children}</section>;
}
