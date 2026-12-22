# Implement the Kitmi redesign

You are implementing a finished design in an existing app. The design decisions are made. Reproduce them; do not invent alternatives.

## Read first, in this order
1. `CLAUDE.md` and `PROGRESS.md` (project rules; they override this file if they conflict)
2. `redesign/IMPLEMENTATION_HANDOFF.md` (where every feature moves, room geometry, 3D notes)
3. Open `redesign/prototype/index.html` in a browser and complete one build, one edit, the steps and an order. Then use `?screen=<name>` for each state.
4. `redesign/tokens/kitmi.css` (every component), `redesign/source/Main.dc.html` (markup and state of the prototype), `redesign/screens/*` (target pictures)

## The direction: Clutch
The interface is a workbench seen from the side. An off-white wall (`#FAF9F5`) meets a periwinkle bench (`#AFA8F5`) at one horizon line. The build stands on the bench and is always the brightest thing on screen. Controls behave like bricks: they hover half a plate above their base, show studs in the gap, and seat when pressed. Fields are hollow. Butter (`#FFE174`) marks the one next thing to do.

## Hard constraints
- Do not edit `src/engine/**`, `server/**`, the `AppState` shape, or the `kitmi:v2`, `kitmi:model` and `kitmi:pendingPrompt` keys. Saved projects must open unchanged.
- Local only. No new network calls except fonts, and self-host those: `@fontsource-variable/gabarito`, `@fontsource-variable/onest`.
- No UI framework, no CSS framework. three stays at 0.187.0.
- Never use "LEGO" in product, brand or feature names. Keep the trademark notice.
- Never show the mock designer or `samples.ts` as AI work. The home build is captioned "Example design" unless it is a saved real designer answer.
- Never imply a design was built by hand. The check reads "Built by hand: Not yet".
- Owned pieces are never charged. Orders stay simulated and say "practice order".

## Tokens
Copy `redesign/tokens/tokens.css`. Exact values:

| Token | Value | Use |
|---|---|---|
| paper | #FAF9F5 | wall, page |
| peri-50 / 100 / 200 | #F3F1FE / #E5E2FC / #CDC8FA | cells / drawer fronts, second buttons / rails, field edges |
| peri-300 / 400 | #AFA8F5 / #9287E8 | bench / bench lip, second button base |
| peri-500 / 600 / 700 | #6F63D9 / #5548BD / #3F3594 | done steps, logo / chosen, focus ring / links, dark button base |
| ink / ink-2 | #2B2456 / #5F5789 | text / quiet text |
| butter-200 / 300 / 400 | #FFEB9C / #FFE174 / #DDB232 | fills / go button / go button base |
| good, warn, bad (on bg) | #1F6E4C on #D7F0E2, #9A4B00 on #FFE6C7, #B23121 on #FFE0D9 | tags, notes |
| radius | 3, 6, 10 px | plates, bricks and controls, panels |
| seat | 90 ms cubic-bezier(.3,0,.6,1) | pressing |
| snap | 260 ms cubic-bezier(.3,1.45,.5,1) | releasing, switching, landing |
| slide | 360 ms cubic-bezier(.2,.8,.2,1) | drawers |
| room | 420 ms cubic-bezier(.2,.8,.2,1) | horizon line |

Type: Gabarito 700 and 800 for titles, buttons and numbers; Onest 400 to 600 for everything else. Display `clamp(48px,7.2vw,104px)/.94`, tracking -.025em. Title `clamp(34px,4vw,56px)/1`. Heading 26 and 20. Body 17 (16 on phones), lead 19 to 20. Detail 14 to 15, never smaller.

## Components to build in `src/ui/`
Port the CSS as is. One file each.

| Component | Class | Requirements |
|---|---|---|
| `Button` | `.k-btn` + `k-go`, `k-dark`, `k-bad`, `k-lg`, `k-s` | Face inside a `<span>`. Rest: 4 px gap with 10 px studs every 20 px. Hover: up 3 px. Active or `aria-pressed`: down 4 px, studs covered. Busy: face bobs, text "Working". Disabled: outline only. |
| `Tray` | `.k-tray`, `.k-in` | Hollow field. 3 px inner top edge, 2 px outline; 3 px periwinkle on focus; red plus a note with `role="alert"` on error. |
| `Prompt` | `.k-prompt` | Growing textarea, Enter sends, Shift+Enter adds a line. |
| `Stack` | `.k-stack` | One `<i>` per step, floor at the bottom, with a transparent vertical range input on top. Current plate is butter, wider, ink ring. Above 90 steps, group plates so each is at least 2 px. |
| `Rail` | `.k-pick` | Buttons with `aria-pressed`. The chosen one is seated. |
| `StudSwitch` | `.k-tog` | Real checkbox; 2-stud piece on a 4-stud base. |
| `Slider` | `.k-range` | Native range. |
| `Option` | `.k-opt` | `role="radio"` in a `radiogroup`, arrow keys move. |
| `Drawer`, `DrawerFront` | `.k-drawers`, `.k-dfront`, `.k-open` | One open at a time, `aria-expanded`, Escape closes. Keep the 1 px radius on `.k-open`. |
| `Piece` | `.k-pc` | 56 px sprite from `assets/pieces`. If a part and color pair is missing from `pieces.json`, render it once with the stage and cache it. |
| `Mark` | `.k-mark[data-s]` | The four-piece logo; `k`, `fox`, `house`, `bridge`. |
| `Modal` | `.k-back`, `.k-modal` | Focus trap, Escape, returns focus. |
| `Stage` | n/a | React wrapper for `redesign/source/stage.ts` with today's `Viewer3D` props plus `frame`, `onReady` and an imperative `assemble` / `lift`. |

## Page by page

**Room** (`#/`, `#/studio`). One layout component owns the wall, bench, header and a single `Stage`. Routes change `frame`, the horizon and the overlay. Never unmount the canvas between them. Use the geometry table in the handoff.

**Home.** Headline "What should we build?". Line: "Say anything. Kitmi designs it in real bricks, then shows you every piece and every step." Prompt with "Build it". Links: "Show me an idea", "I already have bricks". The build turns at .18 rad/s until touched. Below: ideas standing on a continuous plank, "Start with the bricks you have" with the three-way rail and one dot per piece, then the footer notice. Submitting keeps using `PENDING_PROMPT_KEY`.

**Designing.** Quote the person's idea at the top. The mark centered on the bench changes shape every 950 ms. Heading is the current phase from `BuildLoader` (`design`, `build`, `fix`, `finish`) with a four-part bar; the current part is butter. One tip, changing every 7 s. Then "{designer} is designing. Usually about a minute." and the seconds elapsed. Show `phaseDetail` when present.
- Done: load the result, `assemble(1700)`, slide to the studio.
- Failed: "The designer dropped a brick", the reason, "Try again". Keep the text.
- None connected: "Kitmi needs a designer", "Choose a designer" to Prices.

**Studio.** Top left: title, facts line ("159 pieces, 28 steps, 11 cm tall"), butter "Start building", link "Checked: every piece connects" (opens Story). Top right: "Reset view" (add the front or side toggle when `plan.view` is not three-quarter), then the Stack with its number. On the bench: "What should change?" with "Change it" and four suggestions. Bottom: lip and four drawer fronts with live subtitles.
- `componentCount > 1` or `floatingCount > 0`: warn note, butter button "Fix the connection", same repair request as today. Ordering stays blocked.
- Over `maxPieces`: "Trim to N pieces", same request as today.
- `stabilityEstimate === 'poor'`: the link becomes "Checked: may be wobbly" in warn colors.
- `status === 'infeasible'`: warn note with the first message; alternatives in Get it.
- Clicking a brick shows its picture, name, color, step and feature.

**Steps drawer.** 76 px step number, "Add these N pieces" with counts, "Back", butter "Next". Last step says "Finish" and leads to "You built it!". "Print them all" calls today's `printInstructions`.

**Pieces drawer.** Trays by default; table with part number, need, have, buy, each, total on request. Search, only-what-I-need, and the three existing exports. Choosing a tray selects that piece in the model.

**Get it drawer.** Three options from `result.quotes`. The default matches `CheckoutModal`. Cost bars, supplier line, "Review order", "How prices work".

**Tweak drawer.** Whose bricks (market, hybrid, owned), target pieces, budget with its scope, small pieces, smooth tops, color swaps, supplier. Each calls the same `onChange` or `setPricing` as `CustomizePanel`.

**Story drawer.** Conversation, "How it was built" (`details`, plan, special parts, operations), checks, versions.

**My bricks.** Count, "Add bricks" (a set, loose pieces, paste or upload a list), search, sets with copies, trays grouped by color with plus and minus. "Save my list as CSV", "Empty the box" with a confirm dialog. Empty state as drawn.

**Shelf.** Builds on planks with name, pieces, versions. "Rename or delete" reveals the fields. Practice orders below. Empty state: the fox, "Kit is keeping your place".

**Prices** (`#/about`). Price as a stack of cost plates, supplier, all 13 assumptions, "Put the numbers back", base price list, who designs (the model menu options and billing notes), and the exact formula text that is there today.

## Responsive
One breakpoint, 760 px. Header labels stay as text. Drawer subtitles hide and fronts center. In Steps, Back and Next move beside the number so they are always visible. With a drawer open, the facts line hides. Grids use `auto-fit` and need no other rules. Check 360, 390, 768, 1024, 1440 and 1920 wide.

## Motion
Use the tokens. Editing: `lift(480)`, designing screen, `assemble(1700)`. Drawers animate height only. Honor `prefers-reduced-motion` everywhere, including the stage.

## Do not lose
Prompt handoff from Home; message shown at once; one automatic revision with `preferRevision`; versions and restore; live re-price on inventory or pricing change; three inventory modes; budget and its scope; target and hard piece limits; color substitution notes; smooth tops; small or mixed parts; brick inspector; opening view; printable steps with pictures; CSV, missing CSV and wanted-list XML; set copies; loose pieces; plus and minus adjustments; CSV and XML import by paste and file; inventory export and clear; rename and delete projects; simulated orders and list; economics view; 13 pricing inputs and 4 suppliers; designer choice; malformed saved state; WebGL fallback; no console errors.

## Order of work
1. Tokens, fonts, favicon, `kitmi.css`, primitives with a hidden `#/ui` page that shows every state.
2. `Stage` with the new geometry. Run `npm test`; compare one build with `redesign/screens`.
3. Room layout and Home.
4. Designing and the studio shell. Then drawers: Steps, Pieces, Get it, Tweak, Story.
5. Order modal, problem states.
6. My bricks, Shelf, Prices.
7. Proposed additions from the handoff, section 6.
8. Update `scripts/smoke.mjs`: its selectors (`.stage canvas`, `.stage-stats`, `.tab`, `.brick-info`, `.model-btn`, `#composer`, `.project-row`, `table.data`, button names) describe the old screens. Port every check to the new ones. Do not delete a check to make it pass.
9. Remove old CSS and components only after everything passes.

Commit after each step. Do not push.

## Visual checks
Take screenshots at 1440x900 and 390x844 for every screen name in `redesign/README.md` and place them beside `redesign/screens`. Fix any difference in layout, color, type, spacing or wording. Then confirm:
- [ ] One butter button per screen (a selected switch or cost bar may also be butter)
- [ ] No studs on anything that does not connect or press
- [ ] No blurred shadows outside the 3D stage, no gradients, no pill buttons
- [ ] The model is never covered by a drawer or by text
- [ ] Bricks look bevelled, with soft contact shadows once still

## Done when
- `npm test`, `npm run build`, `npm run lint` and the ported `npm run qa:browser` pass
- Every row in the handoff's "Where everything went" table works
- The whole path (type, build, change, step through, order, find it on the Shelf) works with only a keyboard, and again at 390 px
- A project saved by the old app opens in the new one
- axe reports no serious issues on Home, Studio with each drawer, My bricks, Shelf and Prices
- The stage draws no frames after settling, except the slow turn on Home
