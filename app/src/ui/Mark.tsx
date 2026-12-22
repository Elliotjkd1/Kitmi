export type MarkShape = 'k' | 'fox' | 'house' | 'bridge';

/** The four-piece mark. `shape` picks what the pieces make; `on` picks colours for the wall or the bench. */
export function Mark({ shape = 'k', size = 38, on = 'wall', className = '' }: { shape?: MarkShape; size?: number | string; on?: 'wall' | 'bench'; className?: string }) {
  const [brick, stud, sun, tip] = on === 'bench' ? ['#5548BD', '#FAF9F5', '#FFE174', '#FAF9F5'] : ['#6F63D9', '#FAF9F5', shape === 'k' ? '#FFD95A' : '#FFE174', '#AFA8F5'];
  const block = <><rect x="-.56" y="-.95" width="1.12" height="1.9" rx=".14" fill={brick} /><circle r=".27" fill={stud} /></>;
  const slope = (c: string) => <path d="M-.87-.87H.72L-.87.72Z" fill={c} stroke={c} strokeWidth=".16" strokeLinejoin="round" />;
  return (
    <svg className={`k-mark ${className}`} data-s={shape} viewBox="0 0 4 4" style={{ width: size, height: size }} aria-hidden="true">
      <g className="a">{block}</g><g className="b">{block}</g><g className="c">{slope(sun)}</g><g className="d">{slope(tip)}</g>
    </svg>
  );
}
