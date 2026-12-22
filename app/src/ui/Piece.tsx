import sheet from '../assets/pieces.webp';
import sprites from '../assets/pieces.json';
import type { ColorId, PartId } from '../engine/types';

const index = sprites.index as Record<string, number>;

/** Picture of a real part in a colour, from the sprite sheet. Decorative: the name is always written next to it. */
export function Piece({ part, color, size = 56 }: { part: PartId; color: ColorId; size?: number }) {
  const at = index[`${part}|${color}`];
  const look = at === undefined ? {} : { backgroundImage: `url(${sheet})`, backgroundPosition: `-${(at % sprites.columns) * size}px -${Math.floor(at / sprites.columns) * size}px`, backgroundSize: `${sprites.columns * size}px auto` };
  return <span className="k-pc" aria-hidden="true" style={{ width: size, height: size, ...look }} />;
}
