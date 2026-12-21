# PROGRESS — authoritative recovery checkpoint

**Last updated:** 2026-12-20 (session 1)

## Current phase
Phase 3 — application foundation (engine being written).

## Completed
- Phase 0: environment discovered (Node 24.15, npm 11.12, Python 3.13, git 2.52, Codex CLI 0.177 present, Chrome automation MCP present).
- git initialized locally (no remote; never push).
- Vite React-TS app scaffolded at `app/`; deps: three@0.187.0 (0.188 tarball 404'd on registry), @types/three, vitest.
- Research delegated to 2 background agents → `docs/research/{market-competitors,legal-commercial,sourcing-fulfillment,technical-feasibility}.md` (check whether files exist; if missing, research was cut off).

## Decisions (see DECISIONS.md)
- Brand: **Kitwright** (temporary). Client-only TS app, engine in `app/src/engine/`, localStorage persistence.

## Constraints from founder (mid-session)
- Minimize subagents/Codex (token cost). No further delegation.
- On usage limit: stop and wait for reset. Never use overage/credits.

## Codex availability
Installed; not used (founder asked to minimize delegation).

## Exact next action
Write engine modules: catalog → voxel/primitives → templates → parser → decompose → validate → instructions → pricing → inventory → generate; then tests; then UI.
