# FINAL REPORT: Kitwright (internal folder "LegoAI")

**Status: COMPLETE** (prototype + dashboard + docs delivered; see §15–17 for what is not done)
Date: 2026-12-20 · Local git history only (no remote, nothing pushed or deployed).

## 1. Executive summary
A working local web prototype turns a plain-English request into a validated brick model, parts list, price, step-by-step instructions and a simulated order. It supports three inventory modes: only my bricks, complete kit, and my bricks + missing. It has an interactive 3D viewer, conversational edits with version history, inventory management (CSV/BrickLink XML import) and saved projects. A standalone business dashboard covers the market, unit economics and an interactive 12-month financial model, ending with a recommendation. All acceptance scenarios A–H pass automated tests. The interpreter is a **local rule-based parser, not an AI model**, and no design has been **physically** built. The business recommendation is a cautious **GO for a 4-week, ≤$150, digital-first validation sprint**, not a launch.

## 2. What was accomplished
- Research: four cited reports in `docs/research/` (market & competitors, sourcing & fulfilment, legal & commercial, technical feasibility), with evidence labels (Verified / Advertised / Unverified / Estimate).
- Engine (`app/src/engine/`, pure TypeScript): parser → 16 parametric recipes → voxels → scene composition → inventory-aware brick decomposer → validator → instructions → BOM and pricing. 38 unit tests.
- Customer app: landing page, design studio (chat, 3D, Overview / Parts & price / Instructions / Customize tabs), My bricks, Projects, How pricing works (editable assumptions), simulated checkout.
- Business dashboard: `business-dashboard/index.html`, a single file that works over file://.
- Docs: README, CLAUDE, PROGRESS, DECISIONS, BACKLOG, architecture, business plan + interview script, test report + 21 screenshots. Windows launcher (`start.bat` / `start.ps1`).

## 3. How to start the application
Double-click **`start.bat`** in the project root, or in PowerShell:
```powershell
cd C:\Users\ellio\desktop\workspace\LegoAI\app
npm install      # first time only
npm run dev      # then open http://127.0.0.1:5173/
```
Requires Node.js 20+ (tested on Node 24.15).

## 4. How to open the business dashboard
Double-click `C:\Users\ellio\desktop\workspace\LegoAI\business-dashboard\index.html`, or run `start business-dashboard\index.html` from the project root. No server or internet needed.

## 5. Recommended demonstration walkthrough
1. Landing page → click the castle example, or type: **"Build me a small medieval castle with two towers, blue roofs, and a drawbridge for under $75."** (≈119 pieces, kit ≈ $59.99, all checks green.)
2. Drag to rotate, click a brick to inspect it, then press **Build step by step**.
3. Chat: "Make the towers taller, change the roofs to red, and keep both towers." Compare the version history and the new price.
4. Parts & price tab: export CSV or a wanted-list XML. Instructions tab: Printable instructions.
5. **Order…** → compare kit / missing / digital, tick "Show business economics", place a simulated order.
6. My bricks → add "Sample starter tub". Studio → New → "Create something using only the pieces I already own" (0 missing, $0).
7. New → "Create a green turtle with a tiny red house on its back".
8. New → "Build a huge castle with four towers for under $5": the app explains honestly why it can't.
9. Open the dashboard: Unit economics, then Financial model (switch scenarios, edit kit price and acquisition cost), Sensitivity, Recommendation.

## 6. Functional features
- Text → design for 16 subject types with colours by role, sizes, counts (towers), features (roofs, drawbridge, windows...), relations (on top, left/right/front/behind), sign text (A–Z, 0–9), budgets (total or additional).
- Conversational edits: taller/shorter/bigger/smaller, colour changes, add/remove features or subjects, keep N towers, cheaper, simpler/more detail, mode switches, show missing/parts/instructions. Every edit is a restorable version.
- Inventory modes with exact owned/missing allocation; owned parts are never charged; inventory is never silently exceeded; previews never consume inventory (verified in browser QA). Opt-in colour substitution, with every substitution listed.
- Validation shown per design: geometry, inventory, connectivity, estimated stability, plus "Physical build: not yet tested".
- Budget loop (economy decomposition → scale → drop optional features), with honest failure messages and alternatives.
- Unsupported subjects get a nearest supported alternative or a clarifying question; trademarked names are flagged and only generic designs are made.
- Parts list with LDraw colour IDs and part IDs; CSV and BrickLink XML export; printable instructions.
- Inventory: sample collections (illustrative), set copies, loose pieces, ±1 adjustments, CSV and BrickLink XML import and export, search and colour filter.
- Pricing transparency page with editable cost assumptions and supplier profiles; prices update live.
- Projects: rename, open, delete; persisted in localStorage; malformed saved data is handled safely.
- Responsive layout (desktop, mobile); WebGL fallback message.

## 7. Simulated features
- **Checkout and orders**: no payment, no personal data, nothing transmitted. Orders are stored locally and labeled "Simulated".
- **Prices**: computed from sample base part prices and a configurable cost model, not live supplier quotes.
- **Supplier profiles** (house stock, marketplace, Pick a Brick, compatible) are modelled multipliers.
- **Sample collections** are illustrative data, not official set inventories.
- **AI**: there is no AI model. The interpreter is rule-based and labeled as such in the UI.

## 8. Research findings
- The category exists: 2nd Brick (genuine parts, kits from $36.10), BriqMe (compatible, $5 + $0.11/part), Brickoodle (credits, no fulfilment), BrickForgerAI and others. Kitwright is not first to market.
- **No competitor advertises generating new designs from the user's own bricks.** Brickit and Rebrickable only match existing designs. This is the clearest gap. Budget-as-input and transparent buildability are also unclaimed.
- Demand is real but indirect: LEGO 2025 revenue +12%, building sets +18% globally (Circana). There is no data on willingness to pay for AI-generated designs; Brick My World raised ~$152k but its app is rated 2.2★.
- Supply: genuine parts in bulk cost ~$0.04–0.10/pc; buying per order adds ~$4–6 per store in inbound shipping. Compatible bricks cost ~$0.03–0.06/pc landed but carry ~25–35% tariff risk and "not real LEGO" pushback. US de minimis is suspended indefinitely.
- Legal: "LEGO" cannot be in the name or domain (Fair Play policy); physical kits risk CPSIA children's-product obligations (position for 14+, get counsel); Pick a Brick is for personal use only; licensed IP must not be sold.

## 9. Recommended business model
Lead with a **digital "design from my bricks" product** ($4–9 per design, or a few free designs then credits), which has near-zero marginal cost. Upsell a **missing-parts top-up** (≥$25–30 minimum order). Test **complete custom kits at $45–95** as gifts and display pieces, positioned for ages 14+ and adults.

## 10. Recommended fulfillment strategy
Orders 1–10: founder-packed kits from a small genuine "house palette" (the prototype's 14 parts in 8–10 colours), bought in bulk from US BrickLink and Brick Owl sellers **only after paid pre-orders** (≤$120), shipped via USPS Ground Advantage (~$8.60 for ≤1 lb). Do not resell Pick a Brick parts. Next stages: pre-sorted bins and the Brick Owl cart API at 10–100 orders a month; outsourced kitting or compatible private label only after legal counsel, at 100+ a month.

## 11. Estimated financial feasibility
From actual engine output (house-stock profile): a 119-piece castle costs $9.04 in parts, $7.88 in labour (31.5 min at $15/h), $8.60 in shipping and $3.75 in packaging. At a **$59.99** price that gives a **$18.41 (31%) contribution** after Stripe fees and a $10 acquisition cost. Parts are only ~15% of the price; fixed per-order costs dominate, so kits below ~$45 can't reach 30%. In the dashboard's base scenario (5 orders in month 1, +30% a month, 45% kits / 15% top-ups / 40% digital), cash stays positive from a $200 start, and workload, not money, becomes the binding constraint as volume grows. The optimistic scenario exceeds 12 h/week. **All demand inputs are unvalidated assumptions.**

## 12. Important architectural decisions
(Full log: `DECISIONS.md`.) Deterministic recipe → voxel → validated decomposer pipeline instead of an LLM emitting coordinates. Rule-based parser with honest labeling. Inventory-aware decomposition as the core. Standard parts only in v1. Price solved for target contribution margin. Client-only app with localStorage and simulated checkout. Independent temporary brand.

## 13. Actual models and tools used
- **Claude Opus 5.5 in Claude Code**: planning, all code, docs and QA. Two research subagents (Claude, with web search and fetch) wrote the research reports early on. After the user's request to save tokens, no further subagents were used.
- **Codex CLI**: present on the machine but **not used**, at the user's request to minimize token use.
- **Stack**: Node 24.15, npm 11.12, Vite 8, React 19, TypeScript, three.js 0.187, vitest 5, oxlint, playwright-core driving the installed Microsoft Edge for headless QA. The Claude-in-Chrome extension was not connected, so it was not used.
- **No paid APIs, no AI model inside the app, no external services at runtime.**

## 14. Tests executed and results
38/38 engine unit tests · type-check + production build pass · lint 0 errors (26 advisory warnings) · 17/17 headless browser checks (scenarios A–F, checkout, inventory, persistence, inventory-unchanged, malformed state, no console errors) · 7/7 dashboard checks over file://. Seven bugs were found and fixed during QA (see `docs/testing/test-report.md`).

## 15. Known limitations
- Rule-based parser: limited vocabulary, with no understanding outside the 16 subjects (falls back gracefully).
- Blocky voxel aesthetic with 14 part types; no plates, tiles or SNOT; side-by-side subjects are separate assemblies on a shared plinth.
- Stability is an estimate (centre of mass), not physics; **nothing has been physically built**.
- Prices use sample data; colour availability is a sample matrix.
- Single-browser storage; no accounts or sync.
- Generation runs on the main thread (~1–2 s for big builds).
- Tested in Chromium-based Edge only.

## 16. Unresolved technical problems
- Joining side-by-side subjects into one physically connected assembly needs a baseplate or plate part (BACKLOG B2).
- Some designs carry "held by a single stud" warnings (validator flags them; acceptable but weak).
- Lint hook warnings (`set-state-in-effect`) in Studio and Viewer3D are advisory and cause no observed bugs.
- The ~945 kB bundle is not code-split.

## 17. Commercialization blockers
1. No validated willingness to pay (no customer has seen it).
2. Name: "Kitwright" has not been trademark-searched.
3. Physical kits need a legal checklist (CPSIA classification and 14+ positioning, small-parts warning, returns for personalized goods, sales tax).
4. No physical build testing of any design.
5. A real checkout needs a payment provider account and refund policy (deliberately not created).
6. Data terms for any Rebrickable or BrickLink API use are unread and unconfirmed.

## 18. Remaining development priorities
P1: plates, tiles and baseplate (B2) · physically build the 16 recipes (B3) · trademark search (B20).
P2: optional labeled LLM interpreter emitting intent JSON (B1) · more recipes (B4) · real colour availability (B5) · instruction images and PDF (B6) · parser robustness (B10).
P3: LDraw export, Web Worker, Brick Owl cart API. Full list: `BACKLOG.md`.

## 19. Five most important actions you should take next
1. **Physically build 5 of the generated designs** from bricks you own. Note every fix, and film it; this doubles as content.
2. **Interview 15 target users** with the script in `docs/business/business-plan.md`, showing the prototype.
3. **Pick a final name and run a USPTO and domain search** before anything public.
4. **Offer 10 concierge pre-orders** (digital $5–9, kits $45–75), buying parts only against paid orders, and time each kit.
5. **Re-run the dashboard with real numbers** at the end of week 4 and decide go / digital-only / stop against the written criteria.

## 20. Honest recommendation on whether to pursue the startup
**Pursue it as a cheap, time-boxed experiment, not as a committed startup yet.** The differentiator (designs from your own bricks) is real and unclaimed, and the hard technical core already works locally at $0 running cost. Against it: the category is crowded on gifts and kits, willingness to pay for AI-generated designs is unproven, fixed shipping and labour costs squeeze small kits, physical kits carry legal homework, and a founder working 10–15 h a week can hand-pack only a few dozen kits a month. If four weeks and ≤$150 produce at least 3 paid orders from people who aren't close friends, with ≥25% realised margin and a workable time per kit, continue digital-first. If not, stop, or keep it as a strong portfolio project; the engine and dashboard already have that value.

## Addendum: session 2 (2026-12-21)
Built at the founder's request after the original handoff. Everything is local and committed; nothing pushed or deployed.
- **Optional AI interpreter** (D13). A local proxy sends the request to Claude (founder's own account, billed) or to a free open-source model via Ollama. The model returns a plan only; `aiPlan.ts` validates it against the catalogue, and the same deterministic engine builds and prices. It is off by default, labelled in the UI, falls back to the rule-based parser, keeps keys server-side, blocks cross-origin requests and caps calls per hour. **Verified only against a mock model.** No real model was called, so real interpretation quality is untested.
- **Plates and tiles** (most of B2). Display bases are thin plates; the car has a plate chassis and roof; the spaceship has thin two-course plate wings. There is an opt-in "smooth tiled tops" finish. Owned/hybrid modes fall back to bricks when that buys fewer parts. Heights now show in cm.
- **Printable manual** with a rendered picture per step (was a coordinate table). Fixed a colour bug that rendered every brick too dark in the 3D view.
- **Tests:** 65/65 unit, 20/20 browser, 6/6 AI-wiring (mock), build passes, lint 0 errors.
- **Number drift:** plates made some kits slightly cheaper. The 119-piece castle is now $58.99 with $17.83 contribution (30%), down from $59.99 / $18.41. Supplier comparison: $54.99 compatible, $73.99 Pick a Brick, $82.99 per-order BrickLink. The dashboard's financial model still uses the 2026-12-20 snapshot ($59.99 / $9.04 parts), which changes the 12-month projections by well under the uncertainty in the demand assumptions. The recommendation in §20 is unchanged.
