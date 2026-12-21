# Design-first comparison (2026-12-21)

Live results from ChatGPT via the Codex CLI, built by the Kitmi engine. They are generated results, not reference examples, and nothing was physically built. The Willowbank cottage in `examples/willowbank/` is a separate hand-authored reference.

**Prompt:** "Design a 600 piece Tudor style home". **Unrelated subject:** "A cute food truck run by a fox, selling ice cream".

| | Before (old prompt, rebuilt with today's engine) | After: Tudor, run A | After: Tudor, run B (saved) | After: fox truck, run A | After: fox truck, run B (saved) |
|---|---|---|---|---|---|
| Title | Herringbone Gable Cottage | Twinpot Gable House | Twin Pots Tudor House | Little Fox Ice Cream Truck | Fox & Scoop |
| Pieces | 602 | 743 | 565 | 213 | 218 |
| Kit price (estimate) | $132.99 | $165.99 | $135.99 | $80.99 | $80.99 |
| Parts cost (estimate) | $43.92 | $58.68 | $44.42 | $18.89 | $18.05 |
| Real detail parts | 0 | 15 | 11 | 7 | 8 |
| Connected | no (4 assemblies) | yes (2 loose parts removed) | 2 assemblies on the ground | yes (1 loose part removed) | yes (loose parts removed) |
| Design plan | none | yes | yes | yes | yes |
| Time | 59 s | 75 s + 81 s revision | 65 s + 68 s revision | 50 s + 50 s | 61 s + 73 s |

**Screenshots** (`screenshots/`):
- `43-live-tudor-before-rebuilt.png`: before.
- `41-live-tudor-design-first.png`: Tudor, run B.
- `42-live-fox-food-truck.png`: fox truck, run B.
- `01-landing.png`: the upgraded hand-written example.

**Notes**
- Runs A and B came about because a one-off script was picked up by `npm test` and ran a second time. The script has been removed. The answers on disk are from run B. Run A's figures come from rebuilding its answers before they were overwritten.
- Better: the designs have recognisable features, all with real windows, real doors, porches, flower boxes, twin chimney pots and a projecting bay, and each carries a stated plan.
- Still weak:
  - Organic shapes (the fox, the wheels) are crude.
  - The designer still leaves a few loose parts, which the engine now names to the designer and finally removes, with a note in the chat.
  - Two-colour mixes and masonry were not used in these runs.
