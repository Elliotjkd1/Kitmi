# Kitmi: custom brick builds from a sentence (local prototype)

> The product is now called **Kitmi** (renamed from the placeholder "Kitwright"; the folder was "LegoAI"). That name has not been trademark-searched; see `DECISIONS.md` D1.
> LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize or endorse this project.

Type a description such as *"a 600 piece Tudor style home with a jettied upper floor"*. An AI designer you connect (ChatGPT via Codex, OpenAI, Claude or a free local model) writes the shape as a build script, and the engine turns it into real parts. The app produces:

- a 3D model built from real standard parts (bricks up to 4 studs long by default, plates, 45° slopes, tiles), which you can rotate, step through and click to inspect
- a parts list with part IDs, colours, quantities, owned/missing counts and prices
- step-by-step building instructions, viewable in 3D and printable
- a price estimate for a complete kit, a missing-parts order, or digital instructions only
- conversational edits ("add a second chimney", "change the roof to red", "make it cheaper", "use only my bricks"), with version history
- three inventory modes: **only my bricks**, **complete kit** (market parts), or **my bricks + missing**
- a simulated checkout. It collects no payment or personal data and sends nothing anywhere.

There is also a standalone **business dashboard** (`business-dashboard/index.html`). It covers the market, competitors, business model, supply chain, an interactive 12-month financial model with sensitivity and scenarios, marketing, architecture, a roadmap, risks and a founder recommendation.

## Honest limits (read first)

- **Designs come from an AI model you connect; the app has no built-in designer.** With no model connected it says so and designs nothing. The model writes a script of shapes (walls, boxes, roofs, cylinders, cut-outs, paint); the deterministic engine builds it into real parts, removes anything floating, checks every stud connection, prices it, and sends problems back to the model for up to two revisions. Quality depends on the model. The first real test (ChatGPT via Codex, "a 600 piece Tudor style home") gave a recognisable timber-framed house of 602 pieces in about a minute; it is still blocky and simpler than an expert's custom build.
- **No design has been physically built and tested.** Stability is an estimate.
- **Kitmi keeps no stock.** Bricks would go from a supplier to the customer, and the plan is a download. Which pieces exist comes from a dated record (Rebrickable's public data, 2026-12-22), not from a live stock check.
- Prices come from a configurable cost model with sample part prices (about 7 cents of parts per piece). They are not live supplier quotes.
- Sample brick collections are clearly labeled illustrative data, not official LEGO set inventories. Real inventories can be imported as CSV or BrickLink XML.
- Everything is stored in your browser (localStorage). There are no accounts. The only network calls go from the local server to the AI provider you choose.

## Run it on Windows

Requirements: **Node.js 20+** (tested with Node 24.15 / npm 11.12) and a modern browser.

**Easiest:** double-click `start.bat`. It installs dependencies the first time, starts the local server and opens http://127.0.0.1:5173/.

**PowerShell:**

```powershell
cd C:\Users\ellio\desktop\workspace\Kitmi\app
npm install
npm run dev
# open http://127.0.0.1:5173/
```

**Business dashboard:** open `business-dashboard\index.html` directly in a browser by double-clicking it. It needs no server or internet.

```powershell
start ..\business-dashboard\index.html
```

### Tests and checks (PowerShell, in `app\`)

```powershell
npm test                 # 38 engine unit tests (parser, recipes, scenarios A-G, validation, inventory, pricing)
npm run build            # TypeScript type-check + production build
npm run lint             # oxlint
npm run dev              # in one terminal, then in another:
npm run qa:browser       # 13 headless browser checks with screenshots -> docs\testing\screenshots
npm run qa:dashboard     # 7 headless checks of the dashboard over file://
```

The browser QA scripts drive your installed Microsoft Edge or Google Chrome through `playwright-core`; no browser download is needed.

## Plates

Display bases are built from thin plates (1/3 of a brick tall) instead of bricks, and the car uses a plate chassis and roof. Heights are shown in centimetres from real brick and plate heights. In "only my bricks" and "my bricks + missing" modes the engine falls back to bricks when your collection has no plates.

## Smooth tiled tops (optional finish)

Say "give it a smooth tiled finish" (or switch on *Smooth tops* under Tweak) to cap exposed top surfaces with flat tiles, so the model looks less studded. Display bases keep their studs. It adds pieces: about +6 on the small house, +42 on the castle ($59.99 → $69.99). In owned-only mode, a surface is tiled only where you own a suitable tile. Say "show the studs again" to remove it.

## Design first, with real detail parts

The designer is told that design quality comes before size: a smaller, well-proportioned model with depth, real windows and doors and one memorable feature beats a bigger box. It writes a short plan first (defining features, scale, palette, focal point), which the Overview tab shows. It can place genuine special parts:

- windows 1×2×2 and 1×4×3 (with diamond lattice);
- a door frame 1×4×6 with a four-pane door;
- a picket fence;
- 1×1 flowers, round plates, round tiles and round bricks;
- a minifigure.

It also has wedge plates, round corners, curved slopes, arches, cones and inverted slopes, and it can draw flat pictures (crests, signs) with real wedge plates along the edges. `quality.ts` sends a design back when it is too plain.

It can also mix two colours (shingled roofs, weathered stone) and use masonry-profile bricks. The parts list includes every element, glass and doors included. The hand-authored Willowbank cottage in `examples/willowbank/` is the quality benchmark. It is a reference, not something Kitmi generated.

## Connect an AI designer

The designer is required. Settings live in `app\.env.local` (git-ignored; copy `app\.env.example`). Logins and keys stay in the local Node process and never reach the browser. A local cap (`KW_AI_MAX_CALLS_PER_HOUR`, default 60) limits runaway use. Each design is one call, plus one more when the engine asks for a revision.

- **ChatGPT via Codex (set up on this machine):** `codex login` and choose *Sign in with ChatGPT*, then `KW_AI_PROVIDER=codex`. Uses your ChatGPT plan's Codex allowance, with no API key and no separate bill. About 30–90 seconds per design.
- **OpenAI API:** `KW_AI_PROVIDER=openai` and `OPENAI_API_KEY=` from platform.openai.com. Billed separately from ChatGPT plans.
- **Claude:** `ant auth login` (or `ANTHROPIC_API_KEY`) and `KW_AI_PROVIDER=anthropic`. Billed to your Anthropic Console account.
- **Free local open-source model:** install Ollama, `ollama pull qwen3:8b`, `KW_AI_PROVIDER=ollama`. Small local models may struggle to write good scripts.

Restart `start.bat` after changing settings. The Prices page (*Get it* → *How prices work*, or `#/prices`) shows the connected designer under “Who designs”.

## Try these

| Scenario | What to type / do |
|---|---|
| A: new design | "Design a 600 piece Tudor style home with a jettied upper floor and a tall brick chimney." |
| B: modify | "Make the roof dark red and add a second chimney." |
| C: owned only | Go to **My bricks** and add "Sample starter tub", then in the studio: "Something I can build using only the bricks I already own." |
| D: hybrid | "A small cottage, use my bricks and buy the rest." |
| E: creative | "A Japanese pagoda with three tiers and dark red roofs, about 400 pieces." |
| F: impossible | "A big castle for under $5." The app says it can't, and why. |
| G: validation | Every design shows checks: geometry, inventory, connectivity, stability (estimate), physical build (not yet tested). |
| H: dashboard | Open `business-dashboard\index.html`, switch scenarios and edit inputs. |

## Project layout

```
Kitmi/
  app/                    React 19 + TypeScript + Vite + three.js prototype
    src/engine/           pure TS: parser, recipes, voxels, decomposer, validator, instructions, pricing, inventory (+ tests)
    src/components/       3D viewer, studio panels, checkout modal
    src/pages/            landing, studio, inventory, projects, pricing
    scripts/              headless browser QA (smoke.mjs, dashboard-qa.mjs)
  business-dashboard/     single-file interactive dashboard (file://-safe)
  docs/research/          market, sourcing, legal, technical research (cited, labeled)
  docs/architecture/      system design
  docs/business/          business plan summary
  docs/testing/           test report + screenshots
  README.md  CLAUDE.md  PROGRESS.md  DECISIONS.md  BACKLOG.md  FINAL_REPORT.md
  start.bat / start.ps1   Windows launcher
```

## Safety and scope

This is a local prototype. It never deploys, publishes, pushes, emails or contacts anyone, and never charges money. Checkout is simulated. Requests naming licensed or trademarked subjects (e.g. film characters or brand logos) are flagged in the chat, and only a generic, original design is generated.
