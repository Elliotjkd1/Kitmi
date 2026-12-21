# PROGRESS: authoritative recovery checkpoint

**Last updated:** 2026-12-21 (session 2)

## Current phase
**All phases complete (0–6).** FINAL_REPORT.md says `Status: COMPLETE`. The project is in handoff; further work comes from BACKLOG.md when the founder asks.

## Completed milestones
- Phase 0: environment discovered (Node 24.15, npm 11.12, Python 3.13, git 2.52, Codex CLI present, Chrome automation MCP present but extension not connected). Windows 11, PowerShell 5.1. Local git only (no remote). `core.autocrlf=false`.
- Phase 1: research by 2 agents in `docs/research/` (market-competitors, legal-commercial, sourcing-fulfillment, technical-feasibility).
- Phase 2: architecture and decisions in `DECISIONS.md` and `docs/architecture/overview.md`.
- Phase 3: engine (`app/src/engine/`): 16 recipes, voxels, scene composer, inventory-aware decomposer, validator, instructions, pricing, inventory import/export, rule-based parser.
- Phase 4: customer UI (landing, studio with chat/3D/tabs, inventory, projects, pricing page, simulated checkout).
- Phase 5: `business-dashboard/index.html` (single file, file://-safe, interactive 12-month model, sensitivity, scenarios).
- Phase 6: docs, senior review fixes, test report, FINAL_REPORT.

## Session 2 (2026-12-21)
- Optional AI interpreter (D13): local proxy `app/server/aiProxy.ts`, Claude or open-source Ollama model, plan validated by `src/engine/aiPlan.ts`, UI label + toggle, fallback to the parser. Verified with a mock model only.
- Plate layers (part of B2): 11 plate parts; display-base layers and the car chassis/roof are plates; plate layers only hold plates (tested); height shown in cm from real plate/brick heights; owned/hybrid fall back to bricks.
- Smooth tiled tops (part of B2): 6 tile parts, `src/engine/tiles.ts`, opt-in via chat ("smooth tiled finish"), Customize toggle, or the AI plan.

## Current application state
Runs locally with `start.bat`, or `cd app; npm run dev` → http://127.0.0.1:5173/. All acceptance scenarios A–H pass.

## Last successful commands (in `app/`)
`npm test` (65/65) · `npm run build` (pass) · `npm run lint` (0 errors, 25 advisory warnings) · `npm run qa:browser` with the dev server running (19/19) · `npm run qa:ai` against the mock model (6/6) · `npm run qa:dashboard` (7/7).

## Tests completed
See `docs/testing/test-report.md` (unit, build, lint, headless browser, dashboard; 7 bugs found and fixed).

## Known issues
- Side-by-side subjects are separate assemblies on a shared plinth (needs a baseplate/plate part, BACKLOG B2).
- No physical build testing; stability is an estimate.
- Advisory React lint warnings in Studio and Viewer3D.
- PowerShell 5.1 `Get-Content`/`Set-Content` mangle UTF-8; edit with the Edit/Write tools or Node.

## Remaining priorities
BACKLOG.md P1: plates and baseplate (B2), physical build tests (B3), trademark search (B20), interviews (B21), physical-kit legal checklist (B22).

## Resource limitations / founder constraints
- Minimize subagents and Codex (token cost). On a usage limit: stop and wait for the reset. Never use overage or credits.
- The hourly session-only resume cron was removed at completion.

## Codex availability
Installed; not used (the founder asked to minimize delegation).

## Exact next action
Founder: connect a model (README, "Connect an AI model") and try real requests. Next engineering candidate: plate layers in more recipes (spaceship wings, boat/bridge decks), then B3 physical build tests by the founder.
