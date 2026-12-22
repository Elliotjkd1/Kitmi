# Architecture

## Goals that shaped the design
1. Every brick shown, counted, priced and instructed comes from **one stored model** (`Placement[]`), so the 3D view, parts list, price and steps always agree.
2. Geometry is **deterministic and validated**. No component guesses coordinates.
3. Runs locally with **no paid services**. The interpreter is honest about being rule-based.
4. Inventory is a first-class constraint, not a post-hoc filter.

## Data flow

```
text ──► parser.interpret ──► DesignIntent (JSON, versioned per project)
                                   │
                                   ▼
          templates.buildSubject (16 recipes over primitives) ──► VoxelGrid per subject
                                   │
          generate.composeScene (on / left / right / front / behind, shared plinth)
                                   │
                                   ▼
          decompose (inventory-aware tiling) ──► Placement[]  ◄── Inventory (sets×copies + loose + adjustments)
                                   │                          ◄── mode: owned | market | hybrid
                       repairSeams │
                                   ▼
          validate ──► ValidationReport     instructions.assignSteps ──► steps
                                   │
          pricing.buildBom / quote(kit | missing | digital) ◄── PricingConfig (supplier profile, labour, fees, CAC, margin)
                                   │
                                   ▼
                         DesignResult ──► UI (stage, drawers, practice order)
```

`generateDesign` wraps this in search loops:
- **Owned mode:** if the owned stock can't cover the design, retry at smaller scales and without decorations. If that still fails, return an *infeasible* hybrid preview with the exact shortfall plus alternatives: switch to hybrid, or "something from my bricks" (`autoOwned` searches 14 subject types × scales using fast passes).
- **Budget:** economy decomposition → scale down → drop optional features, never the ones the user explicitly coloured. Stop when under budget, or report the lowest price and why.
- **Hybrid:** also offers a zero-purchase alternative when one exists.

## Engine modules (`app/src/engine/`, pure TS, no DOM)
| Module | Responsibility |
|---|---|
| `types.ts` | Shared types: Placement, DesignIntent, Subject, Inventory, BomLine, ValidationReport |
| `catalog.ts` | 14 parts (ID, footprint, kind, base price), 20 colours (LDraw + BrickLink IDs), colour words, sample availability matrix, colour distance |
| `voxel.ts` | Sparse voxel grid (cell → colour, slope facing, feature tag) |
| `primitives.ts` | box, carve, cylinder, disc, dome, roof (hip/gable/cone with slope facing), battlements, wheel, plinth |
| `templates.ts` | 16 parametric recipes with colour roles, params (ranges), features, and a pixel font for signs |
| `parser.ts` | `parseNew` / `interpret` / `applyEdit`: subjects, colours by role, sizes, counts, features, relations, budgets, modes, text, trademark flags, unsupported-subject fallbacks |
| `generate.ts` | Scene composition, search loops, alternatives, messages, `autoOwned` |
| `decompose.ts` | Voxels → bricks: slope pairing, unsupported-first tiling, running bond on odd layers, owned/hybrid part preference, opt-in colour substitution, 8 scan variants, seam repair |
| `validate.ts` | Duplicate IDs, bounds, overlaps, stud-connection graph (slopes have no studs on the sloped half), components, floating parts, single-stud weak joints, centre-of-mass stability, inventory over-allocation, missing steps |
| `instructions.ts` | Bottom-up BFS steps (≤10 bricks per step, each step placeable on earlier ones) and a verifier |
| `pricing.ts` | Supplier profiles, unit prices with colour premium, BOM, weight → USPS shipping, quotes for kit / missing / digital |
| `inventory.ts` | Effective stock, CSV and BrickLink XML import/export, illustrative sample collections |

## UI (`app/src/`)
- `state/store.tsx`: a reducer plus debounced localStorage (`kitmi:v1`). Holds inventory, projects (versions of `DesignIntent` with chat), pricing config and simulated orders.
- `stage/stage.ts`: the one three.js stage. One `InstancedMesh` per geometry and colour, step mode, click picking (instance ID → placement UID), assemble and lift. It stops drawing once the picture has settled.
- `room/Room.tsx`: Home, designing and the studio on that stage, with four drawers in `room/drawers/` (Steps, Pieces, Get it, Tweak) plus the build story, and `room/OrderModal.tsx` (simulated). Without WebGL it shows kept pictures instead.
- `state/useDesigner.ts`: one design or change, from request to saved version. Regenerates from the current intent whenever inventory or pricing changes.
- `pages/BricksPage.tsx`, `ShelfPage.tsx`, `PricesPage.tsx` (editable assumptions, exact formula, designer choice), `HelloPage.tsx`.
- `lib/pictures.ts`: pictures of pieces and saved versions, kept in IndexedDB (`kitmi-pictures`). They can be deleted at any time; they are drawn again.
- `ui/` and `styles/`: shared parts and design tokens. `#/ui` shows all of them.

## Coordinates and units
x/z in studs, y in brick layers. One layer is 1.2 stud units in the viewer (stud pitch 8 mm, brick height 9.6 mm). Slopes carry a `facing` (direction of descent).

## Why not an LLM generating bricks directly?
Research (docs/research/technical-feasibility.md) on BrickGPT and similar systems shows coordinate-emitting models need physics-aware rejection sampling and still produce instability. They are limited to a few brick types and need GPU inference. A recipe/voxel/decomposer pipeline is cheaper, deterministic and fully validated. An LLM fits best *upstream*, turning free text into `DesignIntent` (BACKLOG B1), where mistakes are visible and editable.

## Extension points
- New subject: add a recipe in `templates.ts` (colours, params, features, build function) and its nouns. Tests automatically check every recipe for validity and connectivity.
- New part: add it to `catalog.ts` and `RECT_BRICKS` (or a new kind), and teach `validate.studCells` its stud layout.
- New supplier profile: add it to `SUPPLIERS` in `pricing.ts`.
