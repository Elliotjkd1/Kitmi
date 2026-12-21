# Kitwright prototype (app)

See the project README one level up for setup and usage. Quick reference (PowerShell, from this folder):

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server at http://127.0.0.1:5173/ |
| `npm test` | Engine unit tests (vitest) |
| `npm run build` | Type-check + production build to `dist/` |
| `npm run lint` | oxlint |
| `npm run qa:browser` | Headless browser walkthrough (needs `npm run dev` running; uses installed Edge/Chrome) |
| `npm run qa:dashboard` | Headless check of `../business-dashboard/index.html` over file:// |

Code map: `src/engine/` (pure TypeScript: parser, recipes, voxel → brick decomposer, validator, instructions, pricing, inventory), `src/components/` (3D viewer, studio panels, checkout), `src/pages/`, `src/state/store.tsx` (localStorage).
