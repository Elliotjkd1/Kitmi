import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Button } from './Button';

export interface PromptProps {
  id: string; label: string; value: string; onChange: (v: string) => void; onSubmit: () => void;
  placeholder?: string; action: string; tone?: 'go' | 'dark'; busy?: boolean; style?: CSSProperties;
}

/** One growing line: Enter sends, Shift+Enter adds a line. */
export function Prompt({ id, label, value, onChange, onSubmit, placeholder, action, tone = 'go', busy, style }: PromptProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '60px';
    if (value) el.style.height = `${Math.min(170, Math.max(60, el.scrollHeight))}px`;
  }, [value]);
  const send = () => { if (value.trim() && !busy) onSubmit(); };
  return (
    <form className="k-tray k-prompt" style={style} onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label className="k-sr" htmlFor={id}>{label}</label>
      <textarea ref={ref} id={id} rows={1} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
      <Button tone={tone} size="lg" type="submit" busy={busy} disabled={!busy && !value.trim()}>{action}</Button>
    </form>
  );
}
