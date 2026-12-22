import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';

/** Pick one: the chosen piece is seated. */
export function Rail<T extends string>({ label, value, options, onChange, style }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (id: T) => void; style?: CSSProperties }) {
  return (
    <div className="k-pick" role="group" aria-label={label} style={style}>
      {options.map((o) => <button type="button" key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}

/** A 2-stud piece on a 4-stud base; a real checkbox underneath. */
export function StudSwitch({ checked, onChange, title, note }: { checked: boolean; onChange: (on: boolean) => void; title: string; note?: string }) {
  return (
    <label className="k-tog">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="t" /><span className="k-sm"><b>{title}</b>{note && <><br />{note}</>}</span>
    </label>
  );
}

const COMMIT_KEYS = /^(Arrow|Home|End|Page)/;
/** Native range. onChange follows the thumb; onCommit fires once when it is let go. */
export function Slider({ value, min, max, step, label, onChange, onCommit }: { value: number; min: number; max: number; step: number; label: string; onChange: (n: number) => void; onCommit?: (n: number) => void }) {
  const commit = (el: HTMLInputElement) => onCommit?.(Number(el.value));
  return (
    <input className="k-range" type="range" min={min} max={max} step={step} value={value} aria-label={label}
      onChange={(e) => onChange(Number(e.target.value))} onPointerUp={(e) => commit(e.currentTarget)}
      onKeyUp={(e) => { if (COMMIT_KEYS.test(e.key)) commit(e.currentTarget); }} />
  );
}

export interface OptionItem { id: string; title: ReactNode; note?: ReactNode; right?: ReactNode; left?: ReactNode; disabled?: boolean }
/** Radio cards. Arrow keys move; with `manual` they only move focus and Enter or Space chooses. */
export function OptionGroup({ label, value, options, onChange, manual, style, itemStyle, gap = 10 }: {
  label: string; value: string | null; options: OptionItem[]; onChange: (id: string) => void; manual?: boolean; style?: CSSProperties; itemStyle?: CSSProperties; gap?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const usable = options.filter((o) => !o.disabled);
  const tabId = usable.some((o) => o.id === value) ? value : usable[0]?.id;
  const key = (e: KeyboardEvent, id: string) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d || !usable.length) return;
    e.preventDefault();
    const next = usable[(usable.findIndex((o) => o.id === id) + d + usable.length) % usable.length];
    box.current?.querySelector<HTMLButtonElement>(`[data-opt="${CSS.escape(next.id)}"]`)?.focus();
    if (!manual) onChange(next.id);
  };
  return (
    <div ref={box} role="radiogroup" aria-label={label} style={{ display: 'grid', gap, alignContent: 'start', ...style }}>
      {options.map((o) => (
        <button type="button" key={o.id} data-opt={o.id} className="k-opt" role="radio" aria-checked={o.id === value} disabled={o.disabled} tabIndex={o.id === tabId ? 0 : -1}
          style={{ gridTemplateColumns: o.right === undefined ? 'auto 1fr' : undefined, ...itemStyle }} onClick={() => onChange(o.id)} onKeyDown={(e) => key(e, o.id)}>
          {o.left ?? <span className="k-sock" />}
          <span>{o.title}{o.note && <><br /><span className="k-sm">{o.note}</span></>}</span>
          {o.right}
        </button>
      ))}
    </div>
  );
}
