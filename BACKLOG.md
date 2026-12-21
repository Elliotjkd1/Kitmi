# Backlog

Priority: P1 = before showing real users · P2 = during validation · P3 = after go decision.

## Product / engine
- **B1 (SUPERSEDED by D14: the model now designs the shape).** Optional LLM interpreter. Prompt → `DesignIntent` JSON only (geometry stays deterministic and validated). Off by default; clearly labeled; requires an explicit decision to use a paid API. The fallback is the current parser.
- **B2 (P1, mostly DONE 2026-12-21) Plates, tiles and a baseplate part.** Shipped: smooth tiled tops (opt-in); plate layers (a whole layer is plates or bricks, `VoxelGrid.plates`), used automatically for display bases and by the car chassis/roof and spaceship deck/wings; seam repair now also re-splits plates; owned/hybrid modes fall back to bricks when that uses fewer purchased parts. Still to do: plate layers in more recipes (boat deck, bridge deck), which need the recipes reshaped so the thin layer covers the whole cross-section. Join side-by-side subjects into one assembly (today: "separate assemblies" warning); finer detail; flat roofs.
- **B3 (P1) Physically build 5 AI-generated designs** at default size and record failures. Turn the results into validator rules or recipe fixes. Only then may the UI show "tested build" for a specific design.
- **B4 (OBSOLETE, D14) More recipes:** cat, bird, rocket, plane, lighthouse, windmill, train, flower, lowercase and more punctuation for signs (currently A–Z, 0–9, & + ♥), plus a generic "object" from basic shapes.
- **B5 (P2) Colour availability data.** Replace the sample availability matrix with real per-part colour availability (Rebrickable CSV dumps, subject to their terms).
- **B6 (P2) Better instructions:** a per-step rendered image, a sub-assembly for mounted subjects, and a PDF export with images.
- **B7 (P3) LDraw (.ldr) export** for BrickLink Studio users.
- **B8 (P2) Real set inventories via import:** guided Rebrickable CSV import per set number (the user downloads it themselves; no scraping).
- **B9 (P3) Stability:** torque and overhang checks beyond the centre-of-mass estimate; suggest supports automatically.
- **B10 (OBSOLETE, D14) Parser:** synonyms, typo tolerance, "make the left tower taller" (per-instance edits), undo/redo shortcuts in chat.
- **B11 (P3) Performance:** move generation into a Web Worker (big castles take ~1–2 s on the main thread).

- **B12 (P1) Designer prompt tuning:** collect 10 real requests, score results, adjust `designer.ts`; consider more ops (arches, diagonal beams, stairs).
- **B13 (P1) Honest pricing view:** show parts cost per piece next to typical LEGO® per-piece prices; lead with digital instructions; offer kits only where size makes sense.

## Business
- **B20 (P1) Trademark search** for the final name (USPTO TESS, domain, social handles).
- **B21 (P1) 15 customer interviews** (script in docs/business/business-plan.md).
- **B22 (P1) Physical-kit legal checklist** before any sale: 14+ positioning, small-parts warning, return policy for personalized goods, sales tax; counsel on CPSIA classification.
- **B23 (P2) Pick the payment path** (Stripe Payment Links for concierge orders) and write the refund policy. No real payments in this prototype.
- **B24 (P2) Measure real fulfilment minutes per kit** and update the cost model defaults.
- **B25 (P3) Brick Owl Catalog Cart API** for house-stock refills (read the API terms first).

## Tech debt / known issues
- **T1** Lint warnings: `set-state-in-effect` in Studio and Viewer3D, and a ref read during render in Viewer3D (advisory, no bugs observed).
- **T2** Bundle is ~945 kB (three.js). Code-split the viewer if a landing-page performance budget matters.
- **T3** Side-by-side scene subjects sit on a two-layer plinth. Visually fine, but a real baseplate would be more natural (B2).
- **T4** Generation runs on the main thread; the UI shows a busy state during it.
- **T5** The dev-only `window.__kwViewer` debug handle in Viewer3D is stripped in production builds.
