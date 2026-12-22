import { useEffect, useRef, useState } from 'react';

/** One plate per step, floor at the bottom, with a real vertical range input on top. */
export function Stack({ steps, value, onChange, label = 'Pull to build and unbuild, one plate per step' }: { steps: number; value: number | null; onChange: (n: number) => void; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(330);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRoom(el.clientHeight || 330));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // each plate needs 2 px plus a 1 px gap; past 90 steps (or on short screens) one plate stands for several
  const per = Math.max(1, Math.ceil(steps / Math.min(90, Math.max(12, Math.floor(room / 3)))));
  const plates = Math.ceil(steps / per);
  const now = value == null ? null : Math.floor((value - 1) / per);
  return (
    <div className="k-stack" ref={ref}>
      {Array.from({ length: plates }, (_, i) => <i key={i} className={now == null || i < now ? 'on' : i === now ? 'now' : ''} />)}
      <input type="range" min={1} max={Math.max(1, steps)} step={1} value={value ?? steps} aria-label={label}
        aria-valuetext={`Step ${value ?? steps} of ${steps}`} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
