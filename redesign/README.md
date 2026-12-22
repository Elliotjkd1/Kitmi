# Kitmi redesign package

Design only. Nothing in this folder is wired into `app/`, and nothing outside this folder was changed.

Visual boards (directions, logos, guidelines, components, every screen): https://claude.ai/artifact/75d7UBdsbzfXjTpPB6Qn4x (private to you)

| Folder | What is in it |
|---|---|
| `prototype/index.html` | The interactive prototype. Double-click it. Fonts load from Google Fonts; everything else is local. Add `?screen=steps` (or any name listed below) to jump to a screen. |
| `screens/` | A picture of every board and screen, desktop and phone. |
| `assets/logo/` | Final logo, mark, wordmark, four mark shapes, favicon, app icon, PNG sizes, and the six concepts. |
| `assets/icons/` | Ten interface icons, `currentColor`. |
| `assets/builds/` | Rendered builds with transparent backgrounds. |
| `assets/pieces/` | Sprite sheet of 221 real part and color pairs, with an index. |
| `assets/motion/` | The animated loader as one SVG. |
| `tokens/` | `tokens.css`, `tokens.json`, and `kitmi.css` (every component, plain CSS). |
| `source/` | The 3D stage in TypeScript, the bevelled brick geometry, and the prototype template. |
| `IMPLEMENTATION_HANDOFF.md` | How the design maps onto the existing app. |
| `IMPLEMENTATION_PROMPT.md` | Paste this into Claude Code or another coding agent. |

Screens: `home hello making stuck nodesigner studio steps pieces price tweak story done loose toobig order ordered bricks bricks-add bricks-empty shelf shelf-empty prices`

## What is real and what is staged
- Every build is output of `app/src/engine`, replayed from saved designer answers in `docs/review` and `docs/testing`. The yellow fox truck is the same design recolored by the design agent, then rebuilt by the engine.
- Piece counts, steps, parts and full-kit prices come from the engine. "Mine + new" counts are matched in the prototype by part and color only; the engine also re-cuts bricks to suit the collection, so its numbers will differ.
- The designer wait is sped up from about a minute to six seconds. "Taller", "more detail" and "cheaper" replay the same build.
- Scores in the direction and logo rankings are the design agent's own judgment. No users have tested this.
- "Kitmi" and this logo have not been trademark-searched (BACKLOG B20).
