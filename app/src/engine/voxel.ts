import type { Cell, CellKind, ColorId, Facing } from './types';

/** Sparse occupancy grid: key "x,y,z" (x/z studs, y brick layers). */
export class VoxelGrid {
  cells = new Map<string, Cell>();
  /** Layers built from plates (1/3 brick tall) instead of bricks. A whole layer is one or the other. */
  plates = new Set<number>();

  static key(x: number, y: number, z: number) { return `${x},${y},${z}`; }

  set(x: number, y: number, z: number, color: ColorId, feature: string, kind: CellKind = 'solid', facing?: Facing) {
    if (y < 0) return; // never build below the ground plane
    this.cells.set(VoxelGrid.key(x, y, z), { color, kind, facing, feature });
  }
  get(x: number, y: number, z: number) { return this.cells.get(VoxelGrid.key(x, y, z)); }
  has(x: number, y: number, z: number) { return this.cells.has(VoxelGrid.key(x, y, z)); }
  delete(x: number, y: number, z: number) { this.cells.delete(VoxelGrid.key(x, y, z)); }
  get size() { return this.cells.size; }

  *entries(): Generator<[number, number, number, Cell]> {
    for (const [k, c] of this.cells) {
      const [x, y, z] = k.split(',').map(Number);
      yield [x, y, z, c];
    }
  }

  bounds() {
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const [x, y, z] of this.entries()) {
      minX = Math.min(minX, x); minY = Math.min(minY, y); minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, z);
    }
    if (minX === Infinity) return { minX: 0, minY: 0, minZ: 0, maxX: -1, maxY: -1, maxZ: -1 };
    return { minX, minY, minZ, maxX, maxY, maxZ };
  }

  /** Copy another grid into this one with an offset (later writes win). */
  merge(other: VoxelGrid, dx = 0, dy = 0, dz = 0) {
    for (const [x, y, z, c] of other.entries()) if (y + dy >= 0) this.cells.set(VoxelGrid.key(x + dx, y + dy, z + dz), { ...c });
    for (const y of other.plates) if (y + dy >= 0) this.plates.add(y + dy);
  }

  /** Shift so min x/z = 0 and min y = 0. */
  normalize() {
    const b = this.bounds();
    const next = new Map<string, Cell>();
    for (const [x, y, z, c] of this.entries()) next.set(VoxelGrid.key(x - b.minX, y - b.minY, z - b.minZ), c);
    this.cells = next;
    this.plates = new Set([...this.plates].map((y) => y - b.minY).filter((y) => y >= 0));
  }

  /** Highest occupied layer in a column, or -1. */
  topAt(x: number, z: number) {
    let top = -1;
    for (const [cx, y, cz] of this.entries()) if (cx === x && cz === z) top = Math.max(top, y);
    return top;
  }

  /** Recolor every cell carrying a feature prefix. */
  recolor(featurePrefix: string, color: ColorId) {
    for (const c of this.cells.values()) if (c.feature.startsWith(featurePrefix)) c.color = color;
  }
}
