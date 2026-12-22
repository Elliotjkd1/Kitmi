import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'go' | 'dark' | 'bad';
  size?: 'lg' | 's';
  icon?: boolean; // square, for a single sign
  busy?: boolean;
  face?: CSSProperties; // style of the raised face
  children: ReactNode;
}

/** The seated button: hovers half a plate above its base with studs in the gap, and seats when pressed. */
export function Button({ tone, size, icon, busy, face, className = '', children, onClick, type = 'button', ...rest }: ButtonProps) {
  const cls = ['k-btn', tone && `k-${tone}`, size && `k-${size}`, icon && 'k-ico', busy && 'is-busy', className].filter(Boolean).join(' ');
  return (
    <button {...rest} type={type} className={cls} aria-busy={busy || undefined}
      onClick={(e) => { if (busy) { e.preventDefault(); return; } onClick?.(e); }}>
      <span style={face}>{busy ? 'Working' : children}</span>
    </button>
  );
}
