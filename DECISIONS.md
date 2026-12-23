# Decision log

Each entry: decision · alternatives considered · why · consequence / revisit trigger.

## D1. Independent temporary brand "Kitwright"
- **Alternatives:** keep "LegoAI"; brick-themed names containing "Lego"/"Brick".
- **Why:** LEGO's Fair Play policy forbids the trademark in names and domains (docs/research/legal-commercial.md, risk #2). "LegoAI" stays only as the folder name.
- **Consequence:** no trademark search has been done for "Kitwright". **Run a USPTO/domain search before any public use.**

## D2. Deterministic geometry engine; the interpreter only produces structured intent
- **Alternatives:** an LLM emitting brick coordinates directly (BrickGPT-style); a mesh-to-voxel pipeline.
- **Why:** an LLM emitting coordinates produces floating or overlapping bricks and would need retries plus paid inference. Parametric recipes → voxels → a validated decomposer give a model in which every brick is checked, at $0 cost, deterministically. (See docs/research/technical-feasibility.md.)
- **Consequence:** shapes are limited to 16 recipe types and their parameters and compositions. Variety grows by adding recipes or primitives, or by an optional LLM that emits `DesignIntent` JSON only (BACKLOG B1).

## D3. Local rule-based parser, labeled as such
- **Alternatives:** a Claude/OpenAI API call per prompt.
- **Why:** the brief forbids enabling paid APIs or billing and requires honesty about AI. The parser handles subjects, colours, sizes, counts, features, relations, budgets, modes, edits and trademark flags.
- **Consequence:** unusual phrasings fail gracefully (clarifying question or nearest supported subject). The UI always shows "Interpreter: local rule-based parser — no AI model connected."

## D4. Inventory-aware generation is the core differentiator
- **Why:** research found no competitor that generates *new* designs from a user's own bricks; Brickit and Rebrickable only match existing designs.
- **How:** the decomposer prefers owned parts (owned mode: only owned; hybrid: owned first, then purchase). Colour substitution is opt-in and always listed. Owned-only mode searches scale and features, then tries other subject types (`autoOwned`) for "something from my bricks".

## D5. Part vocabulary: 14 standard parts (bricks 1×1 to 2×8, slopes 45° 2×1/2×2, round 1×1)
- **Alternatives:** plates and tiles, SNOT, Technic.
- **Why:** reliable stud-graph validation, cheap common parts, simple instructions.
- **Consequence:** blocky look; side-by-side subjects can't be joined without a baseplate (shown as a warning). Plates and baseplates are BACKLOG B2.

## D6. Pricing solved for a target contribution margin
- **Formula:** price = (COGS + AI cost + acquisition cost + payment fixed fee) / (1 − margin − payment %), rounded up to .99. COGS includes parts, inbound shipping, packaging, printed instructions, labour at $15/h, USPS shipping, and a 3% replacement allowance.
- **Why:** the founder targets ~30% contribution margin; acquisition cost is never free; labour is valued even though it is unpaid.
- **Default supplier profile:** genuine house stock (×0.7 marketplace prices, no inbound shipping). Buying per order on BrickLink adds about $12 in inbound shipping and makes small kits uncompetitive.

## D7. Budget handling: shrink honestly, never fake
- **Order of attempts:** economy decomposition → scale ×0.88 steps → drop optional decorations, keeping features whose colours the user explicitly set. If still over budget: status "Constraint not met", the lowest achievable price, the reasons (fixed costs), and alternatives (digital instructions).

## D8. Client-only app, localStorage, simulated checkout
- **Why:** no accounts, payments or personal data in a prototype; runs offline; nothing to deploy.
- **Consequence:** projects live in one browser. A backend plus Stripe Checkout comes only after demand is validated.

## D9. Sample collections are illustrative
- **Why:** there is no offline official set-inventory dataset, and inventing official set contents is forbidden.
- **How:** three `SAMPLE-*` collections marked "illustrative / sample data". Unknown set numbers get guidance to import a Rebrickable CSV or BrickLink XML.

## D10. Trademarked or licensed names are flagged, and only generic designs are generated
- **Why:** selling third-party IP is high risk (legal-commercial.md, risk #4).

## D11. Headless QA via playwright-core + installed Edge
- **Why:** the Chrome extension was not connected during the build. playwright-core downloads no browsers and drives the system Edge or Chrome.

## D12. Business recommendation: GO as a 4-week, ≤$150 validation sprint, digital-first
- See FINAL_REPORT.md §18 and the dashboard's Recommendation section.

## D13. Optional AI interpreter behind a local proxy, plan-only
- **Why:** the founder asked for a real AI connection they control. A model is better at free-form language; the deterministic engine is better at geometry, stability and price.
- **How:** Vite middleware (`app/server/aiProxy.ts`) at `/api/ai/*`, off unless `.env.local` sets `KW_AI_PROVIDER`. Providers: `ollama` (open-source, local, free) or `anthropic` (official SDK, structured JSON output, server-side refusal fallback). The model returns an `AiPlan` (closed JSON schema); `planToOutcome` validates it against the recipe catalogue. Same-origin check and an hourly call cap protect a key from other websites and loops. Keys never reach the browser.
- **Consequence:** works only under `npm run dev`/`preview` (a static build has no proxy and silently uses the parser). Real-model quality is untested here: no account or Ollama install was available during the build; the wiring was verified with a mock model.

## D14. The AI model designs the shape; the fixed templates and rule-based parser are removed (2026-12-21)
- **Decision:** a connected model writes a `BuildScript` (box, wall, cylinder, roof, dome, cut, paint, base) against a strict JSON schema (`app/src/engine/designer.ts`). `script.ts` builds it with clamping, floating-cell removal, hollow roofs, two-layer ceilings and two-layer plate bases; the engine critiques the result (floating parts, separate assemblies, piece count vs target, budget) and asks for one revision. Bricks are limited to 4 studs long by default ("small parts").
- **Why:** the founder found the 16 templates too basic and asked for them to be removed ("we will never use this"). A model filling in template parameters could not be creative.
- **Trade-off:** the app needs a connected model to design anything. The browser checks use a free mock designer (`scripts/mock-model.mjs`, not a model). A hand-written Tudor script (`samples.ts`) is the landing showcase and test fixture, labelled "example design".

## D15. Renamed to Kitmi, with a new logo (2026-12-21)
- **Decision:** product name Kitmi (was the placeholder "Kitwright"); repository github.com/Elliotjkd1/Kitmi. New original mark: an isometric 2×2 brick with a spark (`app/public/logo.svg`), orange rather than LEGO red, no lettering inside the mark.
- **Open:** "Kitmi" has not been trademark-searched (BACKLOG B20).

## D16. Design first, with real special parts (2026-12-21)
- **Decision:** the designer prompt now puts design quality before size. The model fills a `plan` (defining features, scale, silhouette, palette, focal point, passes) before writing ops. It builds in passes: structure → depth → materials → functional details → finishing. The hand-authored Willowbank cottage (`examples/willowbank/`) is the quality benchmark, labelled as a reference, never as Kitmi output.
- **Real parts:** a new `part` op places genuine special parts whole:
  - window 60592 and window 60594 with lattice 60607;
  - door frame 60596 with door 60623;
  - picket fence 33303;
  - flower 24866, round plate 6141, round tile 98138 and round brick 3062b;
  - minifigure 973c01 with 3626c and 970c00.

  Extra elements (glass, door, lattice, head, legs) are counted in the parts list and price. `color2` mixes a second colour into whole bricks after decomposition, so the structure is unchanged. `style: "masonry"` swaps visible 1×2 and 2×2 bricks for masonry-profile 98283.
- **Checks:**
  - The validator honours multi-layer parts: occupancy, and studs on top at y + height.
  - Parts only come in colours where they exist in the availability table.
  - The count critique fires only when the customer gave a number and the result is more than 40% off. There is no "make it bigger" push.
  - A revision replaces the first result only when its weighted problem score is lower, or equal while adding detail parts. A tie in issue count no longer wins.
- **Prices** for the new parts use the example's dated US Pick a Brick snapshot (2026-12-21) where known, otherwise estimates.

## D17. No stock: bricks go straight from a supplier to the customer (2026-12-22, replaces the supplier part of D6)
- **Decision (founder):** Kitmi holds no inventory. A supplier sends the bricks to the customer; the building plan is a separate download. The "genuine house stock" profile and the printed booklet cost are gone; saved prices that used them move to the new default.
- **Default supplier: Wobrick (compatible bricks).** The only supplier found that says it sends a single custom kit to a customer. It quotes each order, takes about 4 to 6 weeks, and its bricks are not LEGO®. The alternatives stay selectable: LEGO® Pick a Brick (personal use, so the customer orders) and BrickLink/Brick Owl sellers (usually 3 or 4 parcels). **The founder should confirm this default.**
- **Finding pieces:** `engine/sourcing.ts` has one adapter per supplier. The engine only builds with part/colour pairs that supplier can have; where a colour is not sold in the plain pieces a design needs, the nearest one is used and the designer is told, so it can choose again (up to two rounds). All adapters read a dated record (`live: false`); a live supplier feed would be another adapter behind the local proxy.
- **The record:** `engine/parts-data.json`, made by `scripts/build-parts-data.mjs` from Rebrickable's public CSV files (downloaded 2026-12-22) and the 2026-12-21 Pick a Brick prices in `examples/willowbank`. It replaces the hand-made availability table. It says a piece was in a set in a given year, not that it is in stock. **Open:** Rebrickable's terms could not be read automatically; check https://rebrickable.com/terms/ before any commercial use.
- **Not updated:** the business dashboard and business plan still use house-stock costs from 2026-12-20.

## D18. The boxed-set standard (2026-12-22)
- **Decision (founder):** every design should hold up next to an official set and use many different, fitting pieces.
- **Understand first:** the plan now starts with what the customer means (mistakes in typing or dictation resolved), what the real subject looks like, and 4 to 8 landmarks that must be built and labelled.
- **Shaped parts:** 30 more real parts (wedge plates, round corners, curves, slopes, inverted slopes, arches, cones, round bricks, grille) and 7 colours (Sand Green, Sand Blue and others). Outlines, handedness and studs were measured from the LDraw files.
- **Flat pictures:** the `relief` op draws outlines; `relief.ts` fits wedge plates along slanted edges and `knit.ts` makes sure the layers hold together. Emblems open from above.
- **Quality gate:** `quality.ts` measures variety, plain share, empty walls, lost outline and missing landmarks, and sends shortfalls back with a letter map of the build. At most two revisions (three designer calls; it was two).
- **Limits:** emblems are original drawings inspired by the subject, not copies of official artwork, and registered company logos are declined. The gate measures craft, not likeness: only a person can say whether it looks like the thing.
