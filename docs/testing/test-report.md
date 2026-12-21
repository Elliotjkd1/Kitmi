# Test report

Run date: 2026-12-20; re-run 2026-12-21 after the AI interpreter and smooth-tiles work · Windows 11, Node 24.15, headless Microsoft Edge via playwright-core.

## Summary
| Suite | Command (in `app/`) | Result |
|---|---|---|
| Engine unit tests | `npm test` | **65 / 65 pass** (~6 s): 38 original + 5 AI-plan contract + 18 smooth-tiles + 4 plate layers |
| Type-check + production build | `npm run build` | **Pass** (bundle ~945 kB, mostly three.js) |
| Lint | `npm run lint` | **0 errors**, 25 advisory warnings (16 stylistic `no-this-alias` in recipes; React hook hints) |
| Browser walkthrough | `npm run dev` + `npm run qa:browser` | **20 / 20 pass**, no console errors (adds tiles on/off and the printable manual: one rendered picture per step) |
| AI interpreter wiring | `npm run mock:model` + dev server with `KW_AI_PROVIDER=ollama`, `OLLAMA_URL=http://127.0.0.1:11999` + `npm run qa:ai` | **6 / 6 pass** against a mock model; proxy rejects cross-origin POSTs (403). **No real model was called** (no Ollama install or Anthropic account was available), so real interpretation quality is untested. |
| Dashboard over file:// | `npm run qa:dashboard` | **7 / 7 pass**, no external resources, no console errors |

Screenshots: `docs/testing/screenshots/` (01–14 app, 20–26 dashboard).

## Acceptance scenarios
| # | Scenario | Evidence | Result |
|---|---|---|---|
| A | Castle with two towers, blue roofs, drawbridge, under $75 | Unit test "A" + browser: 119 pieces, 25 lots, kit $59.99, all constraints met, geometry and connectivity verified (screenshot 02) | Pass |
| B | Taller towers, red roofs, keep both towers | Unit test "B" (geometry, quantities, price and steps all change; other features kept) + browser 119 → 139 pieces, $59.99 → $63.99 (03) | Pass |
| C | Only owned pieces | Unit test "C" (never exceeds inventory, $0 extra) + browser with the sample starter tub: 112 pieces, 0 missing, $0 (09) | Pass |
| D | Hybrid owned + missing | Unit test "D" (5 needed, 3 owned → exactly 2 missing, only missing charged) + browser: 58 pieces, 11 missing, $34.99 (10) | Pass |
| E | Green turtle with a tiny red house on its back | Unit test "E" (composite, connected) + browser (11); parser assigns "tiny red" to the house, not the turtle | Pass |
| F | Impossible request (huge castle under $5) | Unit test "F" + browser: "Constraint not met", lowest achievable price and why (fixed costs), alternatives (12) | Pass |
| G | Consistency and validation | Unit test "G" (placements = BOM = instructions for a large composite) + validator defect tests (overlap, floating, duplicate IDs, bad dimensions, over-allocation) | Pass |
| H | Business dashboard | Dashboard QA: all required sections, ≥10 content ideas, 4 charts, inputs recalculate, scenarios flag constraints, file://-safe | Pass |

## What the unit tests cover (`src/engine/engine.test.ts`)
- **Parser (8):** Scenario A parse; composite turtle + house with modifier attribution; colour roles (car/wheels); owned/hybrid/additional-budget detection; clarification instead of guessing; unsupported subjects flagged, not faked; Scenario B edit keeps other features; add/remove/cheaper/missing commands.
- **Every recipe (16):** each of the 16 subject types generates a geometry-valid, fully connected model with no floating bricks.
- **Scenarios A–G (7)**, as in the table above.
- **Validation (2):** overlaps, floating bricks, duplicate IDs, over-allocation, wrong dimensions are detected.
- **Inventory (2):** set copies multiply and adjustments apply; CSV and BrickLink XML import, with bad rows rejected.
- **Pricing (2):** price hits the target contribution margin, and an impossible margin is handled; a missing-parts quote never charges for owned parts.
- **Determinism (1):** the same intent gives the same model.

## Browser checks (`scripts/smoke.mjs`)
Landing 3D showcase renders · A generates with price · B changes piece count · parts list rows · instruction step navigation · simulated checkout completes · inventory sample collection · C 0 missing · D missing count · E composite · F constraint disclosed · clicking the model selects a brick · projects persist across reload · simulated order listed · **inventory unchanged after designing and ordering (358 pieces)** · survives malformed saved state · no console errors. Mobile (390 px) screenshots captured for landing and studio.

## Bugs found and fixed during QA
1. **3D camera stuck at the origin** (empty viewport) when React StrictMode re-mounted the viewer: the fit key now resets on mount.
2. **Modifier mis-attribution:** "green turtle with a tiny red house" made the turtle tiny. Noun-phrase windows now split at connectors ("with", "and", "on"...). A regression test was added.
3. **Mojibake** (`â‰ˆ`, `â€”`) in user-visible messages, caused by PowerShell 5.1 re-encoding: repaired, and file edits now go through Node or the Edit tool.
4. **Mobile header wrapped** into three lines: short nav labels below 960 px.
5. **Double generation** on every chat turn (commit + effect): memoized. This exposed a **stuck busy state** when a pending generation was cancelled, which is now fixed in the effect cleanup (StrictMode-safe).
6. **Malformed localStorage** could crash the app: state is now shape-checked on load.
7. Dashboard: the refund reserve double-counted the replacement allowance (default lowered to 1% and labeled); input grid alignment fixed.

## Not tested / known gaps
- **No physical build** of any design. The stability check is an estimate (centre of mass over the support footprint), not physics.
- No real payment, supplier or shipping integration (all out of scope, and simulated).
- Cross-browser: tested in Edge (Chromium) only; Firefox and Safari are untested.
- Accessibility: keyboard navigation and labels were checked by reading the code (aria labels on controls, focusable buttons); no screen-reader pass.
- WebGL rendered via SwiftShader in headless mode; GPU performance on low-end laptops is unmeasured. A big castle (337 pieces) generates in about 1–2 s on the main thread.
