# Implementation handoff

For whoever builds this in `app/`. The engine (`src/engine/`), the server proxy and the state shape do not change. This is a new shell around them.

## 1. The idea in five rules
1. **One room.** Off-white wall above, periwinkle bench below. The build stands on the bench. Home, designing and the studio are the same room with the same 3D canvas, so moving between them never reloads the model.
2. **Raised, hollow, flush.** Raised things press. Hollow things take something in. Flush things are read. No element mixes two.
3. **Butter means go.** One butter button per screen. Butter also marks the piece being placed, a switch that is on, and a chosen prompt option.
4. **A stud means a connection.** Under a button, on a word that joined the idea, on a switch base. Nowhere else.
5. **Show one thing, keep the rest in drawers.** Everything the old four tabs held is one tap away and nothing was removed.

## 2. Units
1 px = 1 LDraw unit. Plate 8, stud 20, brick 24. Heights in plates, horizontal rhythm in studs. Corners: 3 plates, 6 bricks and controls, 10 panels. All values are in `tokens/tokens.css`.

## 3. Where everything went

| Today | New home |
|---|---|
| Header, 4 links, prototype pill | Header with Build, My bricks, Shelf. Pricing moves to Get it > How prices work (`#/about` still works). The pill becomes "Practice order" wording at checkout plus the footer notice. |
| Landing hero, prompt, 3 chips | Home room: headline, live build, prompt, "Show me an idea" |
| How it works, three modes, examples, disclosure | Ideas on a plank (examples), "Start with the bricks you have" (modes), footer (disclosure) |
| Studio chat | "What should change?" on the bench, plus the Story drawer for the full conversation |
| Message bullets and "How it was built and checked" | Facts line under the title; `<details>` in Story |
| Overview: status tag, messages, alternatives | Facts line when fine. When not fine, a note under the title with one butter fix button. Alternatives list inside Get it, above the options, each with its Apply button |
| Overview: build source | Tweak > Whose bricks? |
| Overview: prices, owned, missing, value, saving | Get it |
| Overview: checks, footprint, height, lots | Story > Checks; height also in the facts line; lots in the Pieces drawer label |
| Overview: design plan, special parts, operations | Story > How it was built |
| Version history and Restore | Story > Versions. Choosing one restores it |
| Parts tab: search, missing only, table, 3 exports, sourcing card | Pieces drawer: search, "Only what I need to buy", "Show part numbers" (table), "Save the list" (3 exports). Sourcing text sits in Get it under the price |
| Instructions tab, stepper, slider, printable | Steps drawer plus the Stack; "Print them all" |
| Customize tab | Tweak drawer |
| Order modal, economics toggle | Review order modal; "Founder view" |
| Model menu | Prices page > Who designs |
| My bricks | My bricks, grouped by color as trays; Add bricks opens three ways in |
| Projects, orders | Shelf; Practice orders below it |

## 4. Room geometry
Horizon and model placement, as fractions of the room. `fill` is the share of the shorter side the model's bounding sphere may take.

| State | Desktop hz / cx / cy / fill | Phone (760 px and under) |
|---|---|---|
| Home | 58% / .72 / .46 / .72 | 61% / .5 / .57 / .9 |
| Designing | 25%, model hidden | 24%, model hidden |
| Studio, drawers closed | 43% / .52 / .4 / .6 | 56% / .45 / .52 / .92 |
| Studio, drawer open | 34% / .5 / .295 / .43 | 31% / .42 / .29 / .5 |

Home is `min(100vh, 940px)` tall, the studio `100vh`, both at least 660 px (640 on phones). Drawer heights: 350 px, Steps 230 px; on phones 50vh and 46vh.

## 5. The 3D stage
`source/stage.ts` is framework-free and reads `Placement[]` with one extra field, `yy = layerOffsets(placements)(p.y)`. Wrap it in a React component with the same props `Viewer3D` has today.

- Camera FOV 26. The prototype opens at direction (.6, .42, .75), slightly lower than the engine's `VIEW_DIRS['three-quarter']` (.62, .55, .75). **Production should use `VIEW_DIRS`**, because the engine's must-see check measures from that direction. Change both together or neither.
- Lighting: one warm key light, a hemisphere fill, room environment at .28. When nothing has moved for 8 frames the stage averages up to 72 jittered samples into soft shadows, then stops drawing. It costs nothing while idle.
- Ground is a shadow catcher, color `#3a2f8f` at 42%. The bench itself is CSS.
- `assemble(1700)` drops bricks in real step order. `lift(480)` takes them away. `setStep(n)` fades earlier steps 50% toward `#EFEDF9`, outlines the current step in ink, and drops the new bricks when moving forward by one.
- `brickGeometry.redesign.ts` is the current geometry with 0.045 stud bevels. It keeps `renderItems`, `edgesFor`, `geometryFor` and `H`, so `stepImages.ts` still works.
- Known browser bug: an opaque scrolling panel over the canvas can make Chromium stop showing the canvas. `.k-open` has `border-radius: 1px` to prevent it. Keep it.
- No WebGL: show the last rendered picture of the build, or today's message if there is none.

## 6. Proposed additions (not in the app today)
Build these last. Each can be dropped without affecting the rest.

| Addition | Notes |
|---|---|
| Words become pieces | A regex over the prompt shows size, budget and "my bricks" as pieces. It only edits the text; the designer still decides. |
| First-visit question | "Got bricks at home?" on `#/hello`, linked from Home. Never forced. |
| "You built it!" | After Finish on the last step. No data stored. |
| Pictures on the shelf | Needs a small snapshot per version (about 40 KB webp). localStorage is limited, so store them in IndexedDB. |
| Assembly and lift animation | Presentation only. |

## 7. Accessibility
Ink on wall 13.4:1, on bench 6.5:1, on butter 10.9:1, quiet text 5.2:1 or better. Touch targets 44 px or more, main buttons 60. The Stack is a real `<input type="range">`, so arrows, Home and End work. Focus is a 3 px periwinkle ring. `prefers-reduced-motion` ends all CSS motion, skips assembly, stops the slow turn and stops the loader. The modal traps focus and closes on Escape (the prototype only does the click outside).

## 8. Known gaps in the design
- Never tested with children or builders. Start with five of each and watch the first minute.
- Steps with more than about eight piece kinds scroll sideways or wrap on phones.
- The fox shape can look stern at large sizes because its ears slope inward. Use it under 160 px or in motion.
- Dark mode is not designed.
