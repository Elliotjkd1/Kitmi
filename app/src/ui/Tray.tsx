import type { CSSProperties, ReactNode } from 'react';

/** Hollow holder for a field: something goes in here. */
export function Tray({ children, bad, className = '', style }: { children: ReactNode; bad?: boolean; className?: string; style?: CSSProperties }) {
  return <span className={`k-tray ${bad ? 'is-bad' : ''} ${className}`} style={{ display: 'block', ...style }}>{children}</span>;
}

/** A labelled tray, with its error under it. */
export function Field({ label, error, children, className = '', style }: { label: ReactNode; error?: ReactNode; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <>
      <label className={`k-field ${className}`} style={style}>{label}<Tray bad={!!error}>{children}</Tray></label>
      {error && <p className="k-note bad" role="alert">{error}</p>}
    </>
  );
}
