// Canonical types for the Kitwright generation engine.
// Coordinates: x/z in studs, y in brick layers (1 layer = 1 standard brick height).

export type ColorId = number; // LDraw color code (also used by Rebrickable for most solid colors)
export type PartId = string; // LDraw / BrickLink design id, e.g. "3001"

export type Facing = 'N' | 'S' | 'E' | 'W'; // N = -z, S = +z, E = +x, W = -x

export interface PartDef {
  id: PartId;
  name: string;
  kind: 'brick' | 'slope' | 'round' | 'tile' | 'plate';
  w: number; // studs along x (default orientation)
  d: number; // studs along z
  h: number; // layers (always 1 in this prototype)
  basePrice: number; // USD, configurable sample estimate (genuine, marketplace average)
}

export interface ColorDef {
  id: ColorId;
  name: string;
  hex: string;
  blId?: number; // BrickLink color id (for wanted-list export)
  trans?: boolean;
}

/** Voxel cell kinds produced by geometry primitives. */
export type CellKind = 'solid' | 'slope';

export interface Cell {
  color: ColorId;
  kind: CellKind;
  facing?: Facing; // for slope cells: direction the slope descends towards
  feature: string; // feature tag (e.g. "tower-1", "roof", "hull") used for diagnostics
}

/** One placed brick: the single source of truth for every customer output. */
export interface Placement {
  uid: string;
  part: PartId;
  color: ColorId;
  x: number; // min corner, studs
  y: number; // layer
  z: number;
  w: number; // footprint after rotation (studs along x)
  d: number; // footprint after rotation (studs along z)
  rot: 0 | 90 | 180 | 270;
  facing?: Facing;
  feature: string;
  step: number; // assembly step (1-based)
  source: 'owned' | 'purchase';
  substitutedFrom?: ColorId; // original requested color when a color substitution was made
}

// ---------- Design intent (structured representation of the request) ----------

export type SubjectType =
  | 'castle' | 'tower' | 'house' | 'car' | 'spaceship' | 'turtle' | 'tree'
  | 'boat' | 'bridge' | 'stadium' | 'robot' | 'wall' | 'pyramid' | 'dog' | 'heart' | 'sign';

export type Relation = 'on' | 'left' | 'right' | 'front' | 'behind';

export interface Subject {
  id: string;
  type: SubjectType;
  scale: number; // 0.5 tiny .. 2 large; 1 = default
  colors: Record<string, ColorId>; // role -> color (e.g. roof, wall, body)
  params: Record<string, number>; // e.g. towers, towerHeight, width, floors
  features: Record<string, boolean>; // e.g. windows, drawbridge, battlements
  text?: string; // for signs / initials
  attachTo?: string; // subject id
  relation?: Relation;
  label: string; // human readable description
}

export type InventoryMode = 'market' | 'owned' | 'hybrid';

export interface DesignIntent {
  subjects: Subject[];
  mode: InventoryMode;
  budget?: number; // USD, customer-facing price limit
  budgetScope?: 'total' | 'additional'; // "under $75" vs "no more than $30 in additional pieces"
  allowColorSubstitution: boolean;
  hollow: boolean;
  smoothTops?: boolean; // cap exposed flat tops with tiles (decorative finish)
  unsupported: string[]; // requested things the engine could not represent
  notes: string[];
}

// ---------- Inventory ----------

export interface InventoryLine { part: PartId; color: ColorId; qty: number }

export interface InventorySetEntry { setNum: string; name: string; copies: number; verified: boolean; lines: InventoryLine[] }

export interface Inventory {
  sets: InventorySetEntry[];
  loose: InventoryLine[];
  adjustments: InventoryLine[]; // negative qty = lost / damaged
}

// ---------- Outputs ----------

export interface BomLine {
  part: PartId;
  color: ColorId;
  qty: number;
  owned: number;
  missing: number;
  unitPrice: number;
  subtotal: number; // full-kit subtotal (qty * unit)
  missingSubtotal: number; // purchase subtotal (missing * unit)
}

export interface ValidationIssue { level: 'error' | 'warning' | 'info'; code: string; message: string; uids?: string[] }

export interface ValidationReport {
  geometryVerified: boolean; // no overlaps / invalid coords / dims
  inventoryVerified: boolean; // allocations within inventory
  connected: boolean; // single connected component, nothing floating
  stabilityEstimate: 'good' | 'fair' | 'poor';
  componentCount: number;
  floatingCount: number;
  weakConnections: number;
  issues: ValidationIssue[];
}
