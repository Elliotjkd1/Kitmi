# PROGRESS — authoritative recovery checkpoint

**Last updated:** 2026-12-20 (session 1)

## Current phase
Phase 5 — business dashboard (engine + customer UI complete, commit 00e59aa).

## Completed
- Phase 4: customer UI (Landing, Studio chat/3D/tabs, Inventory, Projects, Pricing page, simulated Checkout). tsc+build clean, 38/38 unit tests, 13/13 headless browser checks. Fixed: camera not fitting on StrictMode remount; parser modifier windows ("turtle with a tiny red house"); UTF-8 mojibake from PowerShell; mobile nav.
- Phase 0: environment discovered (Node 24.15, npm 11.12, Python 3.13, git 2.52, Codex CLI 0.177 present, Chrome automation MCP present). Windows 11, PowerShell 5.1.
- git initialized locally (no remote; never push). `core.autocrlf=false` set locally.
- Vite React-TS app at `app/`; deps: three@0.187.0 (0.188 tarball 404'd on registry), @types/three, vitest.
- Research complete (2 background agents): `docs/research/{market-competitors,legal-commercial,sourcing-fulfillment,technical-feasibility}.md`.
- Engine complete in `app/src/engine/`: voxel primitives, 16 subject recipes, scene composer (on/left/right/front/behind), inventory-aware decomposer (45° slopes, running bond, overhang anchoring, seam-shift repair, 8 layout variants), validation, instruction steps, pricing/quotes, inventory import/export, rule-based parser.
- Tests: `cd app; npx vitest run` → 38 passed (last run this session).

## Key research conclusions (details in docs/research)
- Competitors exist (2nd Brick, BriqMe, Brickoodle, BrickForgerAI); none found that generate NEW designs from a customer's owned inventory → main differentiator.
- Recommended start: digital designs/instructions for builds from owned bricks + missing-parts top-up; physical kits from a small "house palette" stock, adult-positioned (14+) to avoid children's-product testing burden (needs legal review).
- "LegoAI" name must not be used publicly (LEGO Fair Play policy); temporary brand **Kitwright**.
- Costs: genuine BrickLink ~$0.10/pc avg (2x4 ~$0.15), compatible landed ~$0.06/pc, USPS GA 1 lb ~$7.61–10.67, Stripe 2.9%+$0.30, packaging ~$2.25.
- Wobrick: custom kits from parts lists (GoBricks compatible), dropship, 4–6 weeks end-to-end, no public prices.

## Constraints from founder (mid-session)
- Minimize subagents/Codex (token cost). No further delegation.
- On usage limit: stop and wait for reset. Never use overage/credits.
- An hourly in-session cron (CronCreate, session-only) re-prompts "resume from PROGRESS.md" when idle.

## Known issues
- Side-by-side composite scenes can be several separate assemblies (reported as a warning); a baseplate part is the fix (backlog).
- PowerShell 5.1 Get-Content/Set-Content mangle UTF-8 — edit files with the Edit/Write tools only.

## Codex availability
Installed; not used (founder asked to minimize delegation).

## Exact next action
Write business-dashboard/index.html (single file, embedded CSS/JS, file://-safe; financial model with inputs, sensitivity, scenarios; sources from docs/research). Then docs (README + start.ps1/start.bat, CLAUDE.md, DECISIONS.md, BACKLOG.md, docs/architecture|business|testing), senior review, FINAL_REPORT.md (mark Status: COMPLETE last).

QA tooling: Chrome extension not connected; use `cd app; npm run dev` then `node scripts/smoke.mjs` (headless Edge via playwright-core, 13 checks, screenshots to docs/testing/screenshots).
