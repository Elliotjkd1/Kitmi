# CLAUDE.md: working notes for AI assistants on this repo

## What this is
Kitwright (folder `Kitmi`, formerly `LegoAI`; repo github.com/Elliotjkd1/Kitmi) is a local prototype: text prompt → brick model → parts list → price → instructions → simulated checkout. A standalone business dashboard lives at `business-dashboard/index.html`. Read `PROGRESS.md` first; it is the recovery checkpoint.

## Hard rules
- Local only. Never deploy, publish, push to a remote (unless the user asks for that push in chat), send messages, contact suppliers, create accounts, or enable paid APIs or billing.
- Never use "LEGO" in product, brand or domain names. Use it only as an adjective with ®, plus the trademark notice.
- The parser is rule-based. **Never present it as an AI model** in UI or docs.
- Never claim a design was physically tested. Never present sample collections as official set inventories.
- Owned pieces are never charged. Never silently exceed owned inventory. Previews never consume inventory.
- No fake testimonials, customer counts or reviews.
- The user is token-conscious: do work inline and avoid spawning subagents. On usage limits, stop and wait for the reset; never use overage or credits.

## Commands (PowerShell, in `app/`)
`npm run dev` · `npm test` · `npm run build` · `npm run lint` · `npm run qa:browser` (needs the dev server) · `npm run qa:dashboard`

## Architecture in one breath
`src/engine/` is pure TypeScript with no DOM: `parser.ts` (text → `DesignIntent`, `applyEdit`) → `templates.ts` (16 parametric recipes on `primitives.ts` → `VoxelGrid`) → `generate.ts` (`composeScene`, budget/owned search loops, `generateDesign`) → `decompose.ts` (voxels → real bricks, inventory-aware, running bond, slope pairing, seam repair) → `validate.ts` (overlap, stud graph, floating, weak joints, centre of mass, inventory) → `instructions.ts` (bottom-up steps) → `pricing.ts` (BOM, quotes). UI: `state/store.tsx` (localStorage key `kitwright:v1`), `components/Viewer3D.tsx` (three.js InstancedMesh), `pages/Studio.tsx`.

Coordinates: x/z in studs, y in brick layers (1 layer = 1.2 stud units = 9.6 mm).

## Gotchas
- Windows PowerShell 5.1 `Get-Content`/`Set-Content` mangles UTF-8 (em dashes become `â€”`). Use the Edit/Write tools or Node for file edits. `core.autocrlf=false` is set locally.
- three is pinned to 0.187.0 (the 0.188 tarball returned 404).
- Every recipe must stay valid and fully connected: `engine.test.ts` checks all 16 recipes at several scales. Run `npm test` after touching templates or the decomposer.
- `Viewer3D` must reset its fit key on mount (React StrictMode double-mounts); otherwise the camera sits at the origin.
- The Chrome extension may not be connected. The headless QA scripts use the installed Edge via playwright-core instead.
