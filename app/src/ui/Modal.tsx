import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';

const FOCUSABLE = 'button:not(:disabled),[href],input:not(:disabled),select,textarea,summary,[tabindex]:not([tabindex="-1"])';

/** Dialog: traps focus, closes on Escape or a click outside, and gives focus back. */
export function Modal({ labelledBy, onClose, children, width, alert }: { labelledBy: string; onClose: () => void; children: ReactNode; width?: number; alert?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    if (root) root.inert = true;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!all.length) return;
      const at = document.activeElement;
      if (e.shiftKey ? at === all[0] || at === box.current : at === all[all.length - 1]) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
      else if (!box.current.contains(at)) { e.preventDefault(); all[0].focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('keydown', key, true); if (root) root.inert = false; before?.focus?.(); };
  }, []);
  return createPortal(
    <div className="k" style={{ background: 'none' }}>
      <div className="k-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={box} className="k-modal" role={alert ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} style={{ outline: 'none', ...(width ? { width: `min(${width}px,100%)` } : {}) }}>{children}</div>
      </div>
    </div>, document.body);
}

/** "Are you sure?" for anything that cannot be undone. */
export function Confirm({ title, text, action, onYes, onNo }: { title: string; text: string; action: string; onYes: () => void; onNo: () => void }) {
  return (
    <Modal labelledBy="confirm-title" onClose={onNo} width={460} alert>
      <h2 id="confirm-title" className="k-h">{title}</h2>
      <p style={{ margin: '8px 0 22px' }}>{text}</p>
      <div className="k-row k-wrap" style={{ justifyContent: 'flex-end' }}><Button onClick={onNo}>Keep it</Button><Button tone="bad" onClick={onYes}>{action}</Button></div>
    </Modal>
  );
}
