import { useEffect, useState } from 'react';
import sheet from '../assets/pieces.webp';
import sprites from '../assets/pieces.json';
import type { ColorId, PartId } from '../engine/types';
import { pieceKey, pieceNow, piecePicture } from '../lib/pictures';

const index = sprites.index as Record<string, number>;

/** Picture of a real part in a colour: from the sprite sheet, or drawn once by the stage and kept. Decorative: the name is always written next to it. */
export function Piece({ part, color, size = 56 }: { part: PartId; color: ColorId; size?: number }) {
  const key = pieceKey(part, color);
  const at = index[key];
  const [made, setMade] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (at !== undefined) return;
    let live = true;
    void piecePicture(part, color).then((url) => { if (live && url) setMade({ key, url }); });
    return () => { live = false; };
  }, [at, key, part, color]);
  const url = made?.key === key ? made.url : pieceNow(key);
  const look = at !== undefined
    ? { backgroundImage: `url(${sheet})`, backgroundPosition: `-${(at % sprites.columns) * size}px -${Math.floor(at / sprites.columns) * size}px`, backgroundSize: `${sprites.columns * size}px auto` }
    : url ? { backgroundImage: `url(${url})`, backgroundSize: 'contain' } : {};
  return <span className="k-pc" aria-hidden="true" style={{ width: size, height: size, ...look }} />;
}
