# PROGRESS: authoritative recovery checkpoint

**Last updated:** 2026-12-22 (session 9, at the end of this file)

## Current phase
Session 3: the AI designer replaced the 16 templates and the rule-based parser (D14). Product renamed to Kitmi with a new logo (D15). The repo moved to `C:\Users\ellio\desktop\workspace\Kitmi` (remote github.com/Elliotjkd1/Kitmi; local commits only, nothing pushed unless the founder asks).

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

## Session 4 (2026-12-21): design first, real special parts (D16)
- Designer prompt rewritten per the founder's design-first brief (`examples/willowbank/Kitmi-Prompt.md`): plan before ops, passes, Willowbank as benchmark, no size push; schema has `plan`, `part`, `color2`.
- Real special parts (windows, lattice window, door, picket fence, flowers, round plates/tiles, minifigure), masonry bricks, two-colour mixes; viewer and step pictures draw them; parts list counts their extra elements; `DesignResult.pieces` is the real box count.
- Critique and revision rule changed (weighted score; tie no longer wins). Overview shows the design plan and the detail parts.
- Willowbank reference kit copied to `examples/willowbank/` (36 MB, with licences); the zip in the repo root is git-ignored.
- `qa:browser` now passes `--bypass-lock` so it can run while the founder's own dev server is open.

## Session 5 (2026-12-21): review loop on the alpha branch
- `main` = commit 35c0687 (pushed). New work goes on `alpha` (local until the founder asks to push).
- Review loop tooling in `app/review/`: `npm run review:design` (ROUND=n, live designs, separate vitest config so `npm test` never calls the AI), `node review/shoot.mjs docs/review/roundN name answer.json ...` (replay screenshots), `node review/codex-review.mjs N` (Codex gpt-6.2-astra medium, read-only, structured review).
- Round 1 reviewed (docs/review/round1/review.json) and applied: wheel_pair (4870 + 4624 + 3139), mustSee visibility check, prompt rules, honest piece-target reporting, collapsible chat details. Also hard piece limits (maxPieces) and a new friendly-brick logo.
- Round 2 stopped: Codex reported the workspace is out of credits. Per the founder: wait for the reset, never buy credits. Resume with ROUND=2 (prompts in review/prompts.json).
- Round 1 review items not done yet: sourced per-part colour availability (needs real data), roof rise/ridge capping, a per-design "preview build" action.

## Current application state
Runs locally with `start.bat` → http://127.0.0.1:5173/. `app/.env.local` sets `KW_AI_PROVIDER=codex` (ChatGPT sign-in via the Codex CLI; works).

## Last successful commands (in `app/`)
`npm test` (27/27) · `npm run build` (pass) · `npm run lint` (0 errors) · `npm run qa:browser` (23/23; self-contained, mock designer) · `npm run qa:dashboard` (7/7). One live Codex design: "600 piece Tudor style home" → 602 pieces, 59 s (`docs/testing/live-tudor-codex-round1.json`, screenshot 40).

## Known issues
- Model designs are recognisable but still blocky; detail depends on the model and the prompt in `designer.ts`.
- The live design was 4 separate assemblies (no base op); the critique now flags this so the revision round fixes it. Not yet re-tested live.
- No physical build testing; stability is an estimate.

## Remaining priorities
Prompt tuning against more live requests; honest pricing view (parts cost vs per-piece benchmarks, digital-first); B3 physical builds; B20 trademark search for "Kitmi".

## Resource limitations / founder constraints
- Minimize subagents and Codex (token cost). On a usage limit: stop and wait for the reset. Never use overage or credits.
- The hourly session-only resume cron was removed at completion.

## Codex availability
Codex CLI 0.177.1, signed in with the founder's ChatGPT account; used as the app's AI designer provider (each design uses the plan's Codex allowance).

## Exact next action
Founder: run `start.bat` and try creative requests. Engineering: tune the designer prompt on a few live requests, then the honest-pricing view.

### Session 5b (2026-12-21): review round 2
- Codex credits came back; round 2 ran on 5 prompts. All 5 connected; aquarium 133 of 180 pieces. Codex scores (recognisable/charm/detail/buildable): fox truck 4/4/3/4, bakery 3/3/3/4, red panda 4/3/3/4, delivery van 5/4/4/4, aquarium 2/2/2/4.
- Applied: must-see check now per instance (whole-word label match, "two fish" needs two labelled groups), rays towards the south-east camera, window glass and transparent bricks see-through, openings skipped; composition prompt rule; real 45° slopes as part ops (slope_1x2 = 3040, slope_2x2 = 3039) for ears and snouts; four-pane door mesh fixed; specific status badge ("133 of 180 pieces max").
- Free Ollama fallback (KW_AI_FALLBACK=ollama, qwen3:8b) when the main AI fails; the review loop never falls back.
- Not done: projected visible area from the real camera, plate-height accents (3023) on faces, documented part/colour pairs, wheel clearance checks, "Show focal detail" button.
- review/prompts.json now holds Codex's round-3 prompts (camera shop, rabbit in teacup, luggage cart) plus the bakery as a regression check.

### Session 5c (2026-12-21): review round 3
- Prompts: camera repair shop (<=120), rabbit in a teacup, rolling luggage cart (<=80), bakery regression. All connected, caps met. Codex scores: camera shop 2/2/3/4, rabbit 4/3/3/4, cart 5/3/4/3, bakery 4/4/4/4 (up from 3/3/3/4 in round 2).
- Applied: must-see visibility is now a projected depth-buffer measurement from the viewer's opening camera (designer.ts `visibility`): window frames block, glass and transparent parts do not, lattice blocks about half; an instance needs 35% of its area in view. It now flags the camera shop's side lens (29%) and the round-2 aquarium fish, matching Codex's verdicts.
- New real part: side_eye = 87087 side-stud brick + 98138 round tile (color2) for eyes, lenses and headlights on vertical faces. Composition rule (smallest distinct scale, enclosure around the object, objects right behind the glass).
- Not done: stable instance IDs separate from labels, 3069b tile op, documented part/colour table, wheel clearance, clickable feature views.

### Session 5d (2026-12-21): review round 4
- Prompts: watchmaker's window (<=90), fox in a watering can, station trolley (<=65), camera shop regression. All connected, caps met. Codex: watchmaker 2/3/3/4, fox 3/3/3/5, trolley 5/4/4/5, camera shop 3/3/4/5 (up from 2/2/3/4).
- Applied: must-see IDs ("camera 1 lens" matches only camera 1; "wheel pair" is not a count); visibility feedback names the parts in front ("blocked by ..."); window frames thinned to the real ~2 mm; revisions now ranked by hard problems, then must-see visibility, then other problems; display-window layout rule; tile_1x2 (3069b) part for eyelids, mouths and stripes; folded-ear guidance.
- Not done: street-view / axle-height camera buttons and edit chips, see-through checks for loops and deck gaps, documented part/colour table.

## Session 5e (2026-12-21): review round 5
- Scores (recognisable/charm/detail/buildable): optician 2/2/3/3 (87 pieces against a hard limit of 75), badger 3/3/3/3, handcart 4/3/3/4, watchmaker 2/3/3/4.
- Must-see: ops are grouped by instance ID ("pairs 1 ...", "pairs 2 ..."); unit words (pair/set) count; labels like "sill for two pairs" no longer match.
- Hard piece limit: critique names the excess and the five largest piece groups; an over-cap result is infeasible and Order becomes "Trim to N pieces".
- Prompt: construction pass (seams and frames outside focal marks), supported face marks, side_eye noses, shared instance IDs.
- Next prompts (Codex round 5): footbridge with two arches, seal on a bucket, pottery-shop window.

## Session 6 (2026-12-21): UI pass and review round 6
- Loading screen: BuildLoader (stacking-brick animation, four friendly phases, tips, timer) replaces the raw status text; a small "Designing…" bubble shows in the chat.
- The person's message appears immediately (also for follow-ups); the reply and version are added to the same project when done.
- Model button in the composer: pick the configured designer or its free fallback (server /api/ai/status lists options; an explicit pick never falls back silently).
- "Where the bricks come from" card and a Source column in Parts & price; supplier profiles say who sells the parts.
- Ground budget: prompt rule (one ground layer, 80% of pieces in the subject) and a critique when ground is > 20% of parts or stacked.
- Round 6 scores: footbridge 4/4/3/4, seal 2/3/2/2 (two assemblies; bucket built with a lid), pottery window 2/2/2/4.
- Fixes: cylinder style "vessel" (open top with floor) and "ring"; split-assembly feedback names each part and where it is; Order becomes "Fix connection" when parts are separate; pose rule in the prompt.
- QA: review/shoot-loader.mjs screenshots the loader and sourcing card (mock designer with MOCK_DELAY_MS).

## Session 6b (2026-12-21): round 7 (designs only; Codex ran out of credits before its review)
- Designs: cable car 41 pieces (passenger 21% visible behind the divider), otter in a canoe 134 pieces (was two assemblies), bakery window 60 pieces (three assemblies: glazing and sill never overlap).
- Engine: bridgeGroundLayer re-tiles the bottom plate layer when assemblies only stand side by side (1-wide strips on every layer); the otter and the round-6 seal are now one build each.
- Display bases are notch-free (row and column spans filled) so 1-stud necks cannot split them.
- Ground check no longer counts the engine's own display base.
- Next: Codex review of round 7 (docs/review/round7) when credits return; prompts.json still holds round 7's prompts.

## Session 7 (2026-12-22): round 7 review fixes
Codex reviewed round 7 (cable car 4/3/3/2, otter 3/4/3/2, bakery 2/2/2/1). Done:
- `bridgeGroundLayer` now re-tiles bottom **brick** courses as well as plates (plates first), tries several tiling priorities (plus seeded random tie-breaks if needed), ties bare sill strips onto the model, never re-cuts owned pieces, and never adds pieces beyond a hard cap. All round 5–7 answers now build as one assembly (bakery was 3).
- Critique: poor estimated stability is a hard problem with its cause (centre of mass vs single-stud joints, naming the parts). `preferRevision` ranks a connected model ahead of a split one first.
- Prompt: "Outlines" rule (daylight beside a waving hand, tapered tails, thin overhead trim, spend spare pieces on the focal feature).
- Studio toolbar shows the failed check first ("⚠ 3 separate assemblies", loose parts, "May be wobbly").
Not done from the review: requested opening view / counted-hole checks, separate frame/pane colours and a 1×4×3 clear panel, check-specific suggestion chips.

## Session 8 (2026-12-22): round 8
Work continues on the `alpha` branch (founder, 2026-12-22). The over-budget message now adds up to the price (`engine/generate.ts`).
Live designs (all one assembly on the first try): signal box 51/50 → now 50 after repack, red panda 102, optician 54/55. Codex scores (recognisable/charm/detail/buildable): signal box 3/2/3/4, red panda 3/3/4/4, optician 2/2/4/4. Done:
- `plan.view` ('three-quarter' | 'front' | 'side', in `src/engine/view.ts`): the designer picks the opening camera; the 3D viewer opens on it (Reset view too) and the must-see visibility check projects from the same direction. Studio shows a "3/4 view" / "Front view" toggle when the plan view isn't three-quarter.
- `repackToCap`: over a hard piece cap, re-cuts plain courses into fewer larger parts (never owned pieces), keeping changes only if they add no assembly or single-stud joint.
- Prompt: posed-animal rule (face direction, exposed taper outline, daylight beside a hanging paw).
Not done: counted-opening checks (two lens holes, flag through one window), plate-height thin trim courses, verified part-colour table, grip-point (lift by the trunk) check, feature-specific camera chips. `review/prompts.json` holds round 9's prompts.

## Redesign (branch `redesign`, started 2026-12-22)
Implements `redesign/IMPLEMENTATION_PROMPT.md` ("Order of work", 9 steps). To resume: find the last step marked done here, then do the next. Gate per step: `npm test`, `npm run build`, `npm run lint`, commit.
- **Step 1 done:** tokens, self-hosted fonts, favicon, `src/styles/kitmi.css`, primitives in `src/ui/`, hidden `#/ui` page. Saved designer answers for the example builds are in `src/assets/ideas/`.
- **Step 2 done:** `src/stage/stage.ts` (engine) and `src/ui/Stage.tsx` (React wrapper), bevelled `brickGeometry.ts`, `src/lib/pictures.ts` (pictures drawn once, kept in IndexedDB), `src/lib/ideas.ts` (real saved Codex answers rebuilt by the engine; counts are tested). The opening camera uses the engine's `VIEW_DIRS`, as the handoff asks.
- **Step 3 done:** `src/lib/route.ts`, `src/components/Header.tsx`, `src/room/` (Room, HomeTop, HomeBelow). Old hashes (`#/inventory`, `#/projects`, `#/about`) still work. Compare against the live prototype, not the stills in `redesign/screens`: the stills were pre-rendered and frame the model differently.
- **Step 4 done:** `src/state/useDesigner.ts` (ask, one revision, settings, restore), `src/room/` Making, StudioView and `drawers/` (Steps, Pieces, GetIt, Tweak, Story). The room stays mounted, so a design keeps running while other pages are open. The old Studio files are unused and go in step 9.
- **Step 5 done:** `OrderModal`, and every problem state checked in the browser at both sizes (failed, no designer, question, interrupted, loose parts, over a limit, impossible budget).
- **Steps 6 and 7 done:** `BricksPage`, `ShelfPage` (one picture per version, drawn when it scrolls into view, kept in IndexedDB), `PricesPage` (all 13 numbers, exact formula, designer choice), `HelloPage`, and `src/lib/words.ts` (size, budget and "my bricks" as pieces above the prompt; it only edits the text). "You built it!", assemble and lift came with step 4.
- **Step 8 done:** `scripts/smoke.mjs` ported, all 23 old checks kept, 20 added (axe on every screen, versions, exports, old save, widths 360 to 1920, idle stage, no WebGL): 43/43. It uses the graphics chip when there is one and runs three sessions side by side (about 1 minute). `scripts/fixtures/saved-before-redesign.json` was written by the app before the redesign. `scripts/shot.mjs` and `review/shoot*.mjs` ported too.
- **Step 9 done:** the old screens and `src/index.css` are removed. Every screen was compared before and after; only heading letter spacing changed, and it now matches the prototype. `stage.ts` switches to a plain, still picture when there is no graphics chip or drawing is slow ("Build it" took 7 s there, now 0.5 s). `npm run qa:browser` passes 43/43, also with `QA_SOFTWARE_3D=1`. Next: final walk and self-review.
- **Redesign finished (2026-12-22), on branch `redesign`, not pushed.** Checked at 1440x900 and 390x844: the whole path by mouse and by keyboard alone, every "Do not lose" feature, every problem state, an old save, and each screen beside the prototype. Not checked: a design from the real ChatGPT designer in the new screens (testing used the mock designer), and real phones. Review was a self-review.

## Session 8 (2026-12-22): founder's notes and a full ChatGPT review
Work continues on the `alpha` branch (founder, 2026-12-22). The over-budget message now adds up to the price (`engine/generate.ts`).
- **Stuck change:** a designer that hangs kept the loading screen for up to 5 minutes per request with no way out, and on Windows the timed-out Codex process kept running. Now: Stop on both waiting screens, a 3 minute limit (local model 5), and the whole process tree is ended. The founder's own hang was not reproduced (real changes took 41 s and 115 s); Codex logged dropped connections that afternoon.
- **New screens:** "Making your changes" keeps the build on the bench; the shelf says "Being built now" or "Being changed now" with the moving logo.
- **Review:** `node review/codex-app-review.mjs OUT BASE shots...` (code and screens, 2 Codex requests). Results in `docs/review/redesign/`. Fixed: a background design blanked the open build, renames were overwritten, reloads lost ideas and changes, half-typed changes were lost, steps left out panes and similar pieces, "missing" prices ignored owned bricks, buy-only quantities, designer credit after a restore, versions unreachable with a warning, models cut off by drawers, fee label.
- **Not fixed, needs a decision or another system:** shelf pictures and counts do not follow later changes to My bricks; the designer's name is only in the Story, not beside the build; ending the process tree on macOS/Linux is not done.

## Session 9 (2026-12-22): founder's review notes (7 items), on `alpha`
1. **Shelf names:** a short name from the request until the design has its own title (`lib/names.ts`).
2. **Design quality:** D18. Tested with a hand-drawn crest (`scripts/fixtures/emblem.json`) and the saved designs. **Not tested: a live ChatGPT design with the new prompt** (uses the founder's allowance; ask first).
3. **Before and after:** a change waits on a compare screen until it is kept; "Undo last change" goes back one step.
4. **Zoom** has a near and a far limit.
5. **Drawers:** one height, no remount, Close and "Whole build"; piece pictures are drawn when idle. `node scripts/perf.mjs` measures it.
6. **No stock:** D17.
7. **Tweak:** colors change at once without the designer; Smaller, Bigger, More detail and Cheaper ask the designer; the budget says at once whether it fits; the piece slider and "Color swaps" are gone; the supplier choice moved to Get it.

**Review:** three rounds with an Opus reviewer, which agreed at commit 6ed114b. Known and left for later:
- Some houses on a base use more pieces than needed (26x26 with margin 2: 601, was 496), because the base is joined before the seam repair (`generate.ts`). Keep the smaller result when both orders hold together.
- A very tight piece cap, or a small stock of own bricks, can still split a house in two; the split is reported to the designer.
- A 48x48 house takes 5 to 8 s; a 60x60 one-layer slab about 10 s and it stays in pieces. Free-standing rings 3 studs wide or less can split.
