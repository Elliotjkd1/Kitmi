// Canonical types for the Kitmi generation engine.
// Coordinates: x/z in studs, y in brick layers (1 layer = 1 standard brick height).

export type ColorId = number; // LDraw color code (also used by Rebrickable for most solid colors)
export type PartId = string; // LDraw / BrickLink design id, e.g. "3001"

export type Facing = 'N' | 'S' | 'E' | 'W'; // N = -z, S = +z, E = +x, W = -x

export interface PartDef {
  id: PartId;
  name: string;
  kind: 'brick' | 'slope' | 'round' | 'tile' | 'plate' | 'detail';
  w: number; // studs along x (default orientation; details face +z / south)
  d: number; // studs along z
  h: number; // layers (1 for every non-detail part)
  basePrice: number; // USD, configurable sample estimate (genuine, marketplace average)
  hp?: number; // detail parts: height in plates (a brick is 3 plates)
  look?: 'window' | 'lattice-window' | 'door' | 'fence' | 'flower' | 'round-plate' | 'round-tile' | 'figure' | 'wheels' | 'side-stud' | 'shape' | 'cone' | 'extra';
  // shaped parts, in their own frame (facing south): seen from above, from the side (z, height) or from the front (x, height)
  outline?: [number, number][];
  side?: [number, number][];
  front?: [number, number][];
  grille?: boolean;
  bottomMask?: [number, number][]; // cells that grip the studs below, when not all of them (arches, inverted slopes)
  studMask?: [number, number][]; // detail parts: cells (canonical orientation) that carry top studs, when not all of them
  topStuds?: boolean; // detail parts: carries studs that other parts can connect to
  extras?: { part: PartId; color: 'glass' | 'second' | 'skin' | 'wheel' | 'tyre'; qty: number }[]; // separate elements that complete it (glass, door, head...)
  bl?: string; // BrickLink item number when it differs from the id
}

export interface ColorDef {
  id: ColorId;
  name: string;
  hex: string;
  blId?: number; // BrickLink color id (for wanted-list export)
  trans?: boolean;
}

/** Voxel cell kinds produced by geometry primitives. */
export type CellKind = 'solid' | 'slope' | 'detail' | 'reserved'; // detail = anchor cell of a special part; reserved = its other cells

export interface Cell {
  color: ColorId;
  kind: CellKind;
  facing?: Facing; // for slope cells: direction the slope descends towards
  feature: string; // feature tag (e.g. "tower-1", "roof", "hull") used for diagnostics
  detail?: number; // index of the special part occupying this cell (detail/reserved cells)
  texture?: 'masonry'; // build visible 1x2 bricks here as masonry-profile bricks
  mix?: ColorId; // second colour: about a third of the whole bricks built here take it (shingles, weathered stone)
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
  color2?: ColorId; // detail parts: second colour (door, lattice, minifigure legs)
  feature: string;
  step: number; // assembly step (1-based)
  source: 'owned' | 'purchase';
  flat?: boolean; // a special part inside a plate layer: its studs line up with the plates around it
  substitutedFrom?: ColorId; // original requested color when a color substitution was made
}

// ---------- Design (written by the AI designer, built by the engine) ----------

/**
 * One shape operation. Coordinates: x = studs east, z = studs south, y = brick layers up (1 layer = 9.6 mm,
 * 1 stud = 8 mm). Every field is always present (strict-schema friendly); fields an op does not use are 0 / "".
 */
export interface BuildOp {
  op: 'box' | 'wall' | 'cylinder' | 'roof' | 'dome' | 'cut' | 'paint' | 'part' | 'base' | 'relief';
  x: number; y: number; z: number; // min corner (box/roof/cut/paint), centre (cylinder/dome), start point (wall)
  w: number; h: number; d: number; // size in studs (w along x, d along z) and layers (h)
  x2: number; z2: number;          // wall end point
  r: number;                       // radius in studs (cylinder, dome)
  color: string;                   // colour name from the catalogue
  color2: string;                  // optional second colour: mixed in (shingles, stone) or a part's second colour
  part: string;                    // op "part": which real special part (see DETAIL_PARTS)
  style: string;                   // roof: gable_x | gable_z | hip | pyramid | flat ; others: ""
  points?: number[];               // relief: outline seen from above, x1, z1, x2, z2, ... in studs
  hollow: boolean;                 // box/cylinder: 1-stud shell
  label: string;                   // what this part is ("north wall", "chimney"): used in instructions and feedback
}

export interface BuildScript {
  title: string; summary: string; ops: BuildOp[];
  /** The designer's plan, kept so edits preserve the design decisions. */
  plan?: { readAs?: string; kind?: string; known?: string; landmarks?: string[]; definingFeatures: string[]; mustSee?: string[]; view?: string; scale: string; silhouette: string; palette: string[]; focalPoint: string; passes: string[] };
}

export type InventoryMode = 'market' | 'owned' | 'hybrid';

export interface DesignIntent {
  title: string;
  script: BuildScript;
  mode: InventoryMode;
  budget?: number; // USD, customer-facing price limit
  budgetScope?: 'total' | 'additional'; // "under $75" vs "no more than $30 in additional pieces"
  targetPieces?: number; // e.g. "600 piece" requests (a guide)
  maxPieces?: number; // e.g. "no more than 180 pieces" (a hard limit)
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
