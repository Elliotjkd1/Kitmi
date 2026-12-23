# CLAUDE.md: working notes for AI assistants on this repo

## What this is
Kitmi (renamed from "Kitwright"; folder `Kitmi`, formerly `LegoAI`; repo github.com/Elliotjkd1/Kitmi) is a local prototype: text prompt → brick model → parts list → price → instructions → simulated checkout. A standalone business dashboard lives at `business-dashboard/index.html`. Read `PROGRESS.md` first; it is the recovery checkpoint.

## Hard rules
- Local only. Never deploy, publish, push to a remote (unless the user asks for that push in chat), send messages, contact suppliers, create accounts, or enable paid APIs or billing.
- Never use "LEGO" in product, brand or domain names. Use it only as an adjective with ®, plus the trademark notice.
- Designs come only from a connected AI model (D14). Always label which model designed it; never present the mock designer (`scripts/mock-model.mjs`) or the hand-written example (`samples.ts`) as AI output.
- Never claim a design was physically tested. Never present sample collections as official set inventories.
- Owned pieces are never charged. Never silently exceed owned inventory. Previews never consume inventory.
- No fake testimonials, customer counts or reviews.
- The user is token-conscious: do work inline and avoid spawning subagents. On usage limits, stop and wait for the reset; never use overage or credits.

## Commands (PowerShell, in `app/`)
`npm run dev` · `npm test` · `npm run build` · `npm run lint` · `npm run qa:browser` (needs the dev server) · `npm run qa:dashboard`

## Architecture in one breath
`src/engine/` is pure TypeScript with no DOM: `designer.ts` (prompt, strict JSON schema, `responseToIntent`, `critique`) → `script.ts` (BuildScript ops → `VoxelGrid`; clamps, removes floating cells, hollow roofs, two-layer ceilings and plate bases) (flat pictures: `relief.ts`, `knit.ts`) → `generate.ts` (`generateDesign`, owned/budget handling) → `decompose.ts` (voxels → real parts, inventory-aware, bricks ≤4 studs unless `partSize: 'mixed'`, seam repair) → `validate.ts` → `instructions.ts` → `pricing.ts` and `sourcing.ts` (no stock; dated part records in `parts-data.json`) → `quality.ts` (the boxed-set standard, part of the critique). Providers: `server/providers.ts` (codex, openai, anthropic, ollama) behind `server/aiProxy.ts` (`/api/ai/design`). UI: `state/store.tsx` (localStorage key `kitmi:v2`), `state/useDesigner.ts` (design → critique → up to two revisions; changes wait for the person to keep them), `room/Room.tsx` (Home, designing and the studio share one 3D stage, `stage/stage.ts`), `ui/` (shared parts, seen on `#/ui`), `styles/` (tokens and classes), `pages/` (My bricks, Shelf, Prices, first question).

Coordinates: x/z in studs, y in brick layers (1 layer = 1.2 stud units = 9.6 mm).

## Gotchas
- Windows PowerShell 5.1 `Get-Content`/`Set-Content` mangles UTF-8 (em dashes become `â€”`). Use the Edit/Write tools or Node for file edits. `core.autocrlf=false` is set locally.
- three is pinned to 0.187.0 (the 0.188 tarball returned 404).
- The example Tudor script must stay one connected build: `engine.test.ts` checks it. Run `npm test` after touching `script.ts` or the decomposer. `npm run qa:browser` starts its own server on 5199 with the mock designer; it never uses the founder's ChatGPT allowance.
- `Room` stays mounted but hidden while another page is open, so the 3D model is not reloaded. Browser scripts must therefore click the visible header (`.k-logo >> visible=true`).
- One butter-yellow button per screen; studs only mean "these connect". See `redesign/IMPLEMENTATION_HANDOFF.md`.
- The Chrome extension may not be connected. The headless QA scripts use the installed Edge via playwright-core instead.
