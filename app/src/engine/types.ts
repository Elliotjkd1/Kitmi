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

// ---------- Design (written by the AI designer, built by the engine) ----------

/**
 * One shape operation. Coordinates: x = studs east, z = studs south, y = brick layers up (1 layer = 9.6 mm,
 * 1 stud = 8 mm). Every field is always present (strict-schema friendly); fields an op does not use are 0 / "".
 */
export interface BuildOp {
  op: 'box' | 'wall' | 'cylinder' | 'roof' | 'dome' | 'cut' | 'paint' | 'base';
  x: number; y: number; z: number; // min corner (box/roof/cut/paint), centre (cylinder/dome), start point (wall)
  w: number; h: number; d: number; // size in studs (w along x, d along z) and layers (h)
  x2: number; z2: number;          // wall end point
  r: number;                       // radius in studs (cylinder, dome)
  color: string;                   // colour name from the catalogue
  style: string;                   // roof: gable_x | gable_z | hip | pyramid | flat ; others: ""
  hollow: boolean;                 // box/cylinder: 1-stud shell
  label: string;                   // what this part is ("north wall", "chimney"): used in instructions and feedback
}

export interface BuildScript { title: string; summary: string; ops: BuildOp[] }

export type InventoryMode = 'market' | 'owned' | 'hybrid';

export interface DesignIntent {
  title: string;
  script: BuildScript;
  mode: InventoryMode;
  budget?: number; // USD, customer-facing price limit
  budgetScope?: 'total' | 'additional'; // "under $75" vs "no more than $30 in additional pieces"
  targetPieces?: number; // e.g. "600 piece" requests
  allowColorSubstitution: boolean;
  smoothTops?: boolean; // cap exposed flat tops with tiles (decorative finish)
  partSize?: 'small' | 'mixed'; // small = bricks up to 4 studs long (realistic detail); mixed = any length (fewer pieces)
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
