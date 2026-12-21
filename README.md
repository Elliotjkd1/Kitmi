# Kitwright: custom brick builds from a sentence (local prototype)

> "LegoAI" is only this folder's internal name. The public-facing prototype uses the temporary independent name **Kitwright**. That name has not been trademark-searched; see `DECISIONS.md` D1.
> LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize or endorse this project.

Type a description such as *"a small medieval castle with two towers, blue roofs and a drawbridge for under $75"* and the app produces:

- a 3D brick model built from real standard parts (bricks, slopes, round bricks), which you can rotate, step through and click to inspect
- a parts list with part IDs, colours, quantities, owned/missing counts and prices
- step-by-step building instructions, viewable in 3D and printable
- a price estimate for a complete kit, a missing-parts order, or digital instructions only
- conversational edits ("make the towers taller", "change the roof to red", "make it cheaper", "use only my bricks"), with version history
- three inventory modes: **only my bricks**, **complete kit** (market parts), or **my bricks + missing**
- a simulated checkout. It collects no payment or personal data and sends nothing anywhere.

There is also a standalone **business dashboard** (`business-dashboard/index.html`). It covers the market, competitors, business model, supply chain, an interactive 12-month financial model with sensitivity and scenarios, marketing, architecture, a roadmap, risks and a founder recommendation.

## Honest limits (read first)

- **By default the interpreter is a local rule-based parser, not an AI model.** The UI says so. An optional AI interpreter (Claude or a free local open-source model) can be connected; see "Connect an AI model" below. It understands 16 subject types (castle, tower, house, car, spaceship, turtle, tree, boat, bridge, stadium, robot, wall, pyramid, dog, heart, sign) and their colours, sizes, features, counts, relations ("on its back", "to the left of") and budgets. Anything else gets a clarifying question or a nearest supported alternative.
- Models are blocky, voxel-style designs from 14 standard parts. They are checked for geometry, stud connectivity, floating parts, weak joints and estimated stability. **No design has been physically built and tested.**
- Prices come from a configurable cost model with sample part prices. They are not live supplier quotes.
- Sample brick collections are clearly labeled illustrative data, not official LEGO set inventories. Real inventories can be imported as CSV or BrickLink XML.
- Everything is stored in your browser (localStorage). There are no accounts, no server and no network calls.

## Run it on Windows

Requirements: **Node.js 20+** (tested with Node 24.15 / npm 11.12) and a modern browser.

**Easiest:** double-click `start.bat`. It installs dependencies the first time, starts the local server and opens http://127.0.0.1:5173/.

**PowerShell:**

```powershell
cd C:\Users\ellio\desktop\workspace\LegoAI\app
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

Say "give it a smooth tiled finish" (or tick *Smooth tiled tops* under Customize) to cap exposed top surfaces with flat tiles, so the model looks less studded. Display bases keep their studs. It adds pieces: about +6 on the small house, +42 on the castle ($59.99 → $69.99). In owned-only mode, a surface is tiled only where you own a suitable tile. Say "show the studs again" to remove it.

## Connect an AI model (optional)

Off by default. When connected, the model only turns your sentence into a structured plan; the same deterministic engine still builds, validates and prices the bricks, and anything outside the catalogue is dropped or clamped (`app/src/engine/aiPlan.ts`). The chat says which interpreter handled each request, and a checkbox under the message box switches back to the rule-based parser. If the AI call fails, the app falls back to the parser and tells you.

1. Copy `app\.env.example` to `app\.env.local` (git-ignored; keys never leave the local Node process and are never sent to the browser).
2. Pick one:
   - **Free, open-source, on your machine:** install Ollama (https://ollama.com), run `ollama pull qwen3:8b`, and set `KW_AI_PROVIDER=ollama`. Any Ollama model works via `OLLAMA_MODEL`; larger models follow the schema more reliably.
   - **Claude (billed to your Anthropic Console account):** run `ant auth login` (no key to paste), or put a key in `ANTHROPIC_API_KEY`, and set `KW_AI_PROVIDER=anthropic`. Default model `claude-opus-5-5` at low effort; roughly 2–3k input and a few hundred output tokens per request (about one to two cents at list price). A local cap (`KW_AI_MAX_CALLS_PER_HOUR`, default 60) limits runaway use. Set a spend limit in the Console as well.
3. Restart `npm run dev`. The label under the message box shows the connected model.

No-cost test of the wiring: `npm run mock:model` in one window, then `$env:KW_AI_PROVIDER='ollama'; $env:OLLAMA_URL='http://127.0.0.1:11999'; npx vite` in another, then `npm run qa:ai`.

## Try these

| Scenario | What to type / do |
|---|---|
| A: new design | "Build me a small medieval castle with two towers, blue roofs, and a drawbridge for under $75." |
| B: modify | "Make the towers taller, change the roofs to red, and keep both towers." |
| C: owned only | Go to **My bricks** and add "Sample starter tub", then in the studio: "Create something using only the pieces I already own." |
| D: hybrid | "A small red house, use my bricks and buy the rest." |
| E: composite | "Create a green turtle with a tiny red house on its back." |
| F: impossible | "Build a huge castle with four towers for under $5." The app says it can't, and why. |
| G: validation | Every design shows checks: geometry, inventory, connectivity, stability (estimate), physical build (not yet tested). |
| H: dashboard | Open `business-dashboard\index.html`, switch scenarios and edit inputs. |

## Project layout

```
LegoAI/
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
