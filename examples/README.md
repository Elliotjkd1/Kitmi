# Examples

## willowbank/ — reference build (not Kitmi output)

**Willowbank** is a hand-authored reference cottage, about 1,084 pieces on a 32×32 base. Kitmi uses it as a **quality benchmark** for the AI designer. Kitmi did not generate it, and no Kitmi result should be presented as it.

- Start with `willowbank/Example-Notes.md`, then look at `reference/Willowbank.jpg` and `reference/Willowbank-3D.html`.
- `Kitmi-Prompt.md` is the improvement brief that came with the example.
- `reference/` holds the guide PDF, inventory, BrickLink wanted list, LDraw files and the 3D viewer.
- `data/Willowbank.kitmi.json` is an interchange snapshot. It is independent of Kitmi's BuildScript schema.
- `reproduce/` holds the procedural Python build scripts that produced the example.

### What Kitmi took from it
- A design-first designer prompt: plan first, build in passes, depth and material contrast before size. See `app/src/engine/designer.ts`.
- Real special parts the designer can place:
  - window 1×2×2 and window 1×4×3 with lattice;
  - door frame 1×4×6 with a four-pane door;
  - picket fence 1×4×2;
  - 1×1 flowers, round plates, round tiles and round bricks;
  - a minifigure.
- Two-colour shingle and stone mixes, and masonry-profile bricks.
- Prices and part numbers for those parts come from the example's dated US Pick a Brick snapshot of 2026-12-21. They are estimates, not live quotes.

### Licences and caveats
- 3D components come from the LDraw.org library under CC BY 4.0 / CC BY 2.0 (see `reference/Credits.txt`). Fonts are under OFL and three.js is under MIT; licence files are in `reproduce/`.
- The example's own notes say no physical build has been tested. Digital checks do not establish clutch, sag or real-world stability.
- LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize or endorse this project.
