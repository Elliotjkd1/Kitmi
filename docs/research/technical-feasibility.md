# Technical Feasibility: Text-to-Brick Generation

**Question:** Can a solo developer build a system that turns a plain-text request into a **physically buildable**, inventory-aware brick model with a parts list, price and step-by-step instructions? Which technologies should it use?
**Access date for all sources:** 2026-12-20.

**Evidence labels**
- **Verified**: read directly on a primary source.
- **Supplier claim**: a vendor's or author's own statement.
- **Estimate**: my engineering judgment.
- **Unresolved**: could not be established.

---

## 1. Executive summary

1. **Open-ended text-to-brick is still a research problem.** The best published system, **BrickGPT** (CMU, ICCV 2025), produces stable models only in a **20×20×20 grid**, using **8 rectangular brick types** with no slopes or plates, trained on **21 object categories**, with a median of about 41 s per model on GPU. Behavior on prompts outside those categories was not evaluated (Verified, https://arxiv.org/html/2505.05469v3).
2. **The practical architecture for a startup:**
   - An LLM produces **structured design intent (JSON)**, not bricks.
   - Deterministic code turns that intent into voxels, then into bricks via an **inventory-constrained merge or optimization**.
   - The bricks are checked with a **connectivity and stability analysis**.
   - The result is emitted as **LDraw**, with a BOM and layer-by-layer instructions.

   Every step after the LLM is testable, debuggable and license-clean.
3. **Data and format stack:**
   - LDraw for geometry and IDs (CC BY 2.0/4.0, attribution required).
   - Three.js (MIT) `LDrawLoader` or simple box rendering for the browser.
   - A Rebrickable CSV catalog for part, color and cross-reference IDs. Its license is **Unresolved**; verify before commercial use.
4. **BrickGPT is usable** as an optional backend for small sculptural shapes. Code, model and dataset are MIT (Verified). It inherits the **gated Llama-3.2-1B license**, and its accurate stability mode needs **Gurobi** (commercial license cost). The fallback connectivity-only mode is "less accurate" (Verified, https://github.com/AvaLovelace1/BrickGPT).
5. **Recommended roadmap:** parametric and template generators now, then a mesh-to-brick "legolization" pipeline, then a learned generator (BrickGPT-style or fine-tuned) once real order data exists.

---

## 2. Why an AI image is not a buildable model

An image generator (or "a picture of a LEGO castle") gives **pixels of a plausible surface**. A buildable model needs all of the following, and an image provides none of them:

| Requirement | Image provides? | Why it matters |
|---|---|---|
| Full 3D geometry, including back and inside | No (one view, hallucinated) | Every brick must exist in 3D |
| Real part IDs from a finite catalog | No. Image "bricks" are often non-existent shapes or impossible stud counts | You must buy and ship actual parts |
| Grid alignment (20 LDU stud pitch, 8 LDU plate steps) | No | Bricks only connect on the stud lattice |
| Connectivity: every brick attached by studs | No | Disconnected islands fall apart |
| Structural stability under gravity and clutch limits | No | Overhangs and long cantilevers collapse |
| Interlocking (staggered seams) | No | Stacked columns with aligned seams split apart |
| Color availability per part | No | Many part and color combinations are not produced |
| An assembly sequence | No | Each step must be physically reachable and supported |
| Exact counts and price | No | Needed for the BOM and pricing |

**Conclusion (Estimate):** images can serve as *inspiration or preview*. The product's core value is the deterministic pipeline that guarantees the last six rows.

**Product warning:** do not show customers AI-generated "photos" of a model unless they are renders of the actual brick file. Otherwise you sell something you cannot ship.

---

## 3. Research landscape

### 3.1 BrickGPT (earlier name "LegoGPT"), Carnegie Mellon, 2025

**Paper:** "Generating Physically Stable and Buildable Brick Structures from Text", Pun, Deng, Liu, Ramanan, Liu, Zhu. arXiv 2505.05469, v1 2025-05-08, v3 2025-11-13. ICCV 2025 (oral), pp. 14798–14809. Verified: https://arxiv.org/abs/2505.05469

**Naming:** the project was publicized as **LegoGPT** in May 2025 (press: Tom's Hardware, Dezeen, Fast Company). It was renamed **BrickGPT**, and the paper title changed from "LEGO® Designs" to "Brick Structures". The Hugging Face repo is still `cmu-gil/LegoGPT`. Verified, https://huggingface.co/cmu-gil/LegoGPT. This name change is a useful trademark lesson for this startup too.

**Technical details (Verified, arXiv v3 HTML):**

| Aspect | Detail |
|---|---|
| Representation | Text tokens, one line per brick, `{h}x{w} ({x},{y},{z})`, raster order from bottom to top |
| Grid and parts | 20×20×20. Bricks 1×1, 1×2, 1×4, 1×6, 1×8, 2×2, 2×4, 2×6, all 1 brick tall and axis-aligned. **No plates, slopes or tiles.** |
| Base model | LLaMA-3.2-1B-Instruct with LoRA (rank 32, alpha 16), 3 epochs, 8× RTX A6000, about 12 h |
| Dataset | **StableText2Brick**: 47k+ stable structures from 28k+ unique ShapeNetCore objects in **21 categories**, with captions. Captions omit color. |
| Validity during decoding | Each brick is checked for format, library membership, bounds and collisions, and resampled if invalid |
| **Physics-aware rollback** | After generation, if any brick is unstable, the design is rolled back to just before the first unstable brick and generation resumes. Up to 100 rollbacks; median 2; 1.2% exceed the limit. |
| Stability analysis | From StableLego: a nonlinear program with static force-equilibrium constraints, solved with **Gurobi**. Per-brick score 0–1, where 0 means unstable. |
| Color | Added after generation, by FlashTex UV texturing or by uniform per-brick LDraw colors |
| Results (250 prompts) | 100% valid, 98.8% stable, CLIP 0.324 |
| Speed | Median **40.8 s** per structure |
| Assembly | A dual-arm robot assembled models, and humans built them. Results shown qualitatively only. |
| Stated limitations | Fixed small library and grid, 21 categories. Slopes and tiles are future work. |

**Code and licensing (Verified, https://github.com/AvaLovelace1/BrickGPT):**
- "The BrickGPT model, StableText2Brick dataset, and majority of the BrickGPT code are licensed under the MIT License." The ImportLDraw and FlashTex submodules may differ.
- Outputs are `output.png`, `output.txt` and **`output.ldr`**.
- It needs **gated Llama 3.2 access** (an HF token). Llama 3.2 is under Meta's Community License, which allows commercial use under its conditions (attribution, an acceptable-use policy, a threshold of 700M monthly active users). Read the license text before commercial use; this is an Estimate, not re-read today.
- Gurobi is "optional but recommended". Without it, `--use_gurobi False` uses a simpler, less accurate connectivity method.

**Suitability for this startup:**

| Criterion | Assessment |
|---|---|
| Suitable for | Small, monolithic, sculpture-like objects (chair, mug, guitar, sofa, bench) |
| Not suitable for | Arbitrary user requests ("a dragon guarding my dorm"), detail, color logic, plates, slopes, scale |
| Complexity | Medium. Needs a GPU for reasonable latency, plus Python service hosting. |
| License | Commercially usable (MIT plus the Llama license) |
| Maintenance | Academic code, so it may go stale |

**Recommended use:** an **optional "sculpt" backend** and a research benchmark. Do not build the core product on it.

### 3.2 Other research

| Work | Contribution | Relevance | Source |
|---|---|---|---|
| **Testuz, Schwartzburg & Pauly (EPFL, 2013)**, "Automatic generation of constructable brick sculptures" | Voxelize a mesh, then do a layout via iterative random-weak-connection reconfiguration. Hollowing to cut brick count. **User-specified limits on brick-type counts (inventory constraint).** | Directly relevant: the classic inventory-aware legolization algorithm | Verified, https://infoscience.epfl.ch/record/189856/files/lego.pdf |
| **Luo et al., SIGGRAPH Asia 2015, "Legolization: optimizing LEGO designs"** | Shape plus color plus a **force-based stability analysis**. Iterative refinement around weak portions. | The canonical stability-aware layout paper | Verified, https://history.siggraph.org/?p=210389 ; DOI 10.1145/2816795.2818091 |
| Lee et al. (genetic algorithms, SM-GA) | A split-and-merge GA that always produces feasible, connected layouts from voxels | An alternative optimizer | Verified (summary in search results) |
| **Eurographics STAG 2022**, "outside-in priority-based heuristic for voxel aggregation" | Fast heuristic brick layout, **code available** (univr-vips.github.io/bricks) | A practical, fast baseline to study | Verified, https://diglib.eg.org/bitstream/handle/10.2312/stag20221256/057-067.pdf |
| **StableLego** (Liu et al.) | A force-equilibrium stability solver, used by BrickGPT | The stability oracle | Referenced in BrickGPT (Verified) |
| **BrickAnything** (Ni et al., arXiv 2605.26182, May/Aug 2026) | Point-cloud-conditioned autoregressive brick generation with structure-aware tree tokenization, validity-constrained decoding and adaptive rollback. Code at github.com/xjtunzy/BrickAnything. | A geometry-to-brick path: pair with a text-to-3D model. Code license **Unresolved**. | Verified (abstract), https://arxiv.org/abs/2605.26182 |
| **Prompt-to-Product** (arXiv 2508.21063, 2025) | Generative brick assembly with bimanual robots | Robotics angle; low near-term relevance | Verified (listing) |
| "Text2Lego" | I found no distinct, established paper by this name during this session | Treat as Unresolved | — |

---

## 4. Formats, catalogs and data

### 4.1 LDraw format and parts library

**Units (Verified, LDraw File Format Specification https://ldraw.org/article/218):**

| Measure | LDU |
|---|---|
| Brick width or stud pitch | **20** |
| Brick height | **24** |
| Plate height | **8** |
| Stud diameter | 12 |
| Stud height | 4 |

One LDU is about 0.4 mm. Three plates equal one brick.

**Axes:** −Y is up. A part's origin is at the top center of the part, not including studs.

**Line type 1 (part reference):** `1 <colour> x y z a b c d e f g h i <part.dat>`, with a 3×3 rotation matrix. Files are plain text, `.ldr` or multi-part `.mpd`. Steps are marked with `0 STEP`, which maps directly to instruction steps.

**Common part IDs (well established; validate against the library):**

| Type | Parts |
|---|---|
| Bricks | 3001 = 2×4, 3003 = 2×2, 3004 = 1×2, 3005 = 1×1, 3010 = 1×4, 3009 = 1×6, 3008 = 1×8, 2456 = 2×6 |
| Plates | 3024 = 1×1, 3023 = 1×2, 3022 = 2×2, 3020 = 2×4 |
| Tiles | 3069b = 1×2 |
| Slopes | 3040 = 45° 2×1, 3039 = 45° 2×2 |

**Color codes (examples):** LDraw 0 black, 1 blue, 2 green, 4 red, 14 yellow, 15 white, 19 tan, 70 reddish brown, 71 light bluish gray, 72 dark bluish gray.

**ID mapping matters.** **BrickLink color IDs differ** from LDraw. For example, BrickLink black = 11, red = 5, light bluish gray = 86 (Estimate from domain knowledge; verify against Rebrickable's color cross-reference). Part numbers also differ sometimes between LDraw, BrickLink and LEGO element IDs. A mapping table is a **required core component**.

**Library license (Verified, https://www.ldraw.org/legal-info and CAreadme):**
- Parts edited on or after 2023-03-05 are **CC BY 4.0**. Some older parts remain **CC BY 2.0**; 74.8% were CC BY 4.0 as of release 2302.
- **Attribution is required:** name the creator, link the work, and name the license.
- Commercial use is allowed with attribution.
- Debian treats the CC BY 2.0 subset as non-free. That only matters for redistribution purity.

**Suitability:** excellent. It is the lingua franca: Studio opens .ldr and .mpd (Verified, https://studiohelp.bricklink.com/hc/en-us/articles/6502277722647-Import-formats), and Three.js loads it.

**Maintenance:** low, since the format is stable and decades old.

### 4.2 Rebrickable downloadable database

**What it is:** gzipped CSVs at `https://cdn.rebrickable.com/media/downloads/`, refreshed as **daily snapshots**, together **under 15 MB**. Files include:
- `colors`, `parts`, `part_categories`, `part_relationships`, `elements`
- `sets`, `themes`, `minifigs`
- `inventories`, `inventory_parts`, `inventory_sets`, `inventory_minifigs`

Verified for colors, parts, inventories and inventory_parts via https://alexwlchan.net/2025/lego-inventory-spreadsheets/. Rebrickable's API docs tell bulk users to "use the CSV files from the Downloads page". The other file names are an Estimate.

**Value:**
- Part-to-color availability: which colors a part has appeared in, derived from inventories. This is crucial for "don't generate a part in a color that doesn't exist".
- Cross-reference IDs (LDraw, BrickLink, LEGO).
- **Set inventories**, so a customer can say "I own sets 10696 and 21034" and the app expands that into an owned-parts inventory. That is the core of the inventory-aware feature.

**License: Unresolved.** rebrickable.com returned HTTP 402 to automated fetches for /downloads/, /terms/ and /api/v3/docs/, and the API docs point to a separate Terms page for data use.

**Action:**
- Before commercial launch, read https://rebrickable.com/downloads/ and the Terms page manually.
- Add visible attribution ("Catalog data from Rebrickable.com") regardless.
- Consider emailing Rebrickable about commercial use. That is the founder's call; I did not contact them.

**Prototype risk:** low, since it is local development use.

### 4.3 BrickLink Studio .io format

- Older `.io` files are **ZIP archives encrypted with the password `soho0909`**, containing `model.ldr` in standard LDraw syntax (Verified, https://wiki.ldraw.org/wiki/IO).
- Newer files are reportedly unencrypted ZIPs (forum claim, Unresolved). Other entries such as `modelv2.ldr` may also exist.
- **Recommendation:** do **not** write .io. Export **.ldr/.mpd**, which Studio imports natively, plus a **BrickLink XML Wanted List**, which Studio can also import as a parts palette (Verified, Studio import formats page).
- Reading customer-supplied .io files is a nice-to-have (unzip, then parse model.ldr). Studio is proprietary, so the format is undocumented and may change.

---

## 5. Rendering: Three.js and React Three Fiber

| Option | Suitability | Complexity | License | Notes |
|---|---|---|---|---|
| **Three.js `LDrawLoader`** | High fidelity. Loads .ldr/.mpd using the LDraw library, or "packed" single-file models. Companion `LDrawConditionalLineMaterial` and `LDrawUtils` exist. | Medium. Must serve the parts library, or pre-pack per model, because the full library is large. | MIT (Three.js); parts CC BY | Verified as listed Three.js addons (https://threejs.org/docs/). Packing behavior is an Estimate. |
| **Instanced box-plus-stud geometry (custom)** | Excellent for the generator's own palette (bricks and plates as boxes, studs as cylinders). One `InstancedMesh` per part type renders thousands of bricks smoothly. | Low | MIT | **Recommended for the MVP.** Use LDrawLoader later for exotic parts. |
| **React Three Fiber plus drei** | Very good for a React UI: orbit controls, step slider, exploded views | Low–medium | MIT (Estimate; well known) | Choose R3F if the app is React; plain Three.js otherwise |

**Instruction rendering:** draw step N with earlier bricks at full color, new bricks highlighted, and future bricks hidden. Export PNGs per step with headless rendering (Puppeteer with WebGL) and compile them to PDF. **Complexity:** medium.

---

## 6. Generation pipeline design

### 6.1 LLM to structured design intent (recommended) vs direct brick output

| Approach | Pros | Cons | Verdict |
|---|---|---|---|
| **LLM outputs brick coordinates directly** (general LLM, no fine-tuning) | Simple to try | General LLMs are poor at 3D spatial consistency: collisions, floating bricks, wrong counts. Unverifiable. Grows linearly with brick count, and is slow and costly for 300+ bricks. | **Reject** as the primary path |
| **Fine-tuned brick LLM** (BrickGPT-style) | Learned shapes, with built-in validity and rollback | Narrow training distribution, needs GPUs, fixed tiny grid | Later stage, optional |
| **LLM outputs design intent JSON**, then deterministic geometry | Reliable, testable, fast. Works with any capable LLM. Easy to enforce scale, budget and palette. The LLM does what it is good at: semantics, decomposition, color choices. | Expressiveness is limited by the primitive and template vocabulary | **Recommended now** |

**Example intent schema (Estimate; design sketch):**
```json
{
  "title": "Red cottage with chimney",
  "category": "building",
  "footprint_studs": [16, 12],
  "budget_usd": 60, "max_pieces": 400,
  "palette_policy": "house_palette | owned_inventory | any_purchasable",
  "components": [
    {"type": "box", "name": "walls", "origin": [0,0,0], "size": [16,12,9], "hollow": true, "color": "red",
     "openings": [{"face": "front", "kind": "door", "pos": [7,0], "size": [2,5]}]},
    {"type": "gable_roof", "name": "roof", "on": "walls", "pitch": "45", "color": "dark_bluish_gray"},
    {"type": "box", "name": "chimney", "origin": [12,8,9], "size": [2,2,5], "color": "light_bluish_gray"}
  ]
}
```
Validate it with JSON Schema or Zod. Reject or repair invalid output with a retry loop. Primitives to support first:
- box (solid or hollow)
- cylinder or disc (voxelized)
- sphere and ellipsoid
- wedge or gable roof (stepped plates, or 45° slopes)
- extruded 2D silhouette (letters, logos, animal profiles)
- pixel-art mosaic (2D image to plates or tiles)
- figure templates

### 6.2 Voxelization

**Unit choice (Estimate):**
- Voxel = 1×1 stud footprint × **1 plate** (8 LDU) height. A brick is 3 voxels tall.
- That gives plate-level vertical resolution, which slopes and roofs need.
- A simpler v1 can use brick-height voxels, as BrickGPT does.

**Sources of voxels:**
- (a) Parametric primitives from the intent JSON.
- (b) Later, meshes from text-to-3D models, using surface voxelization (triangle–box overlap) plus flood-fill to make them solid, then hollowing to an N-voxel shell, as in Testuz et al.

**Color assignment:** per voxel, from the component color or mesh texture. Quantize to the **allowed palette** in CIELAB space.

### 6.3 Brick layout: greedy merging and constraint optimization

**Greedy layer merging (recommended v1):**
1. Per layer, per color region, fill with the largest bricks first (2×4, 2×6, 1×8 … 1×1).
2. **Alternate orientation and offset on odd and even layers**, so seams stagger and every brick bridges at least two bricks below it.
3. Score candidates with: −bricks used, +number of distinct supporting bricks below, −aligned vertical seams.

This is O(voxels) and runs in milliseconds for thousands of voxels.

**Inventory-constrained version:**
- Treat available counts per (part, color) as hard limits.
- When a large brick runs out, fall back to equivalent smaller combinations: 2×4 becomes 2×2+2×2, or 4×(1×2).
- When a color runs out, either (a) substitute an interior color, since hidden interior voxels can be any color (a big saving), or (b) report a shortfall so it can be purchased.

This directly implements "build from what you own, buy the rest".

**ILP / CP-SAT (v2, for quality):**
- Binary variable x_{p,o,pos} for each candidate placement of part p in orientation o at position pos.
- **Constraints:**
  - Each voxel covered exactly once.
  - Σ placements of (part, color) ≤ inventory, or a purchase variable with a price cost.
  - Connectivity is hard to express exactly. Approximate it with "each brick overlaps ≥1 brick below", or with lazy cuts.
- **Objective:** minimize purchase cost + α·piece count + β·weak-connection penalty.
- **Solver:** Google OR-Tools CP-SAT (Apache-2.0, free), not Gurobi (commercial).
- **Scale:** feasible per layer or per region for models up to a few thousand voxels. Use the greedy result as the warm start.
- **Complexity:** medium–high.

**Alternatives:**
- Testuz-style randomized local reconfiguration of weak connections.
- Lee et al. genetic algorithms.
- The STAG 2022 outside-in heuristic, which has open code to study.

### 6.4 Stability and buildability analysis

| Level | Method | What it catches | Complexity |
|---|---|---|---|
| L0 | **Collision and grid validity** | Overlaps, out-of-catalog part-color pairs | Trivial |
| L1 | **Connectivity graph.** Nodes are bricks; an edge means a stud–tube overlap, weighted by stud count. Union-find gives a **single connected component**. Bricks must reach the ground through a support path. | Floating islands, unattached bricks | Low |
| L2 | **Weak-link heuristics**: articulation points and bridges in the graph (Tarjan), single-stud connections carrying heavy subtrees, cantilever length beyond N studs, aligned seams through many layers | Likely break points; flag for redesign | Low–medium |
| L3 | **Force-based static equilibrium** (Luo 2015, StableLego): per-brick forces, with clutch limited by friction capacity (BrickGPT uses F_T = 0.98 N) | True gravitational stability | High. Needs an NLP or LP solver. A simplified LP version is possible with OR-Tools GLOP or SciPy `linprog`. |

**Recommendation:**
- Ship L0–L2 in the MVP.
- Add a simplified LP force check (L3-lite) for designs that fail the L2 heuristics.
- Use **design rules in generation**, such as stagger seams, hollow shells with internal pillars, and a maximum 2-stud cantilever per layer, so that most designs are stable by construction.

### 6.5 Instruction generation

1. Order bricks **bottom to top by layer** (z). Within a layer, order by connectivity from already-placed bricks, then by spatial sweep for readability.
2. **Check buildability per step:** every new brick must connect to the existing structure or the baseplate. Hanging parts need the brick below present first. Top-down studs make layer order almost always valid for basic bricks. SNOT and Technic connections break this, so avoid them in v1.
3. Group into **steps of 3–8 bricks**, so each step's new parts are visually distinct. Emit `0 STEP` in LDraw. Render per-step images plus a parts-callout list per step.
4. Optionally split into **submodels** (roof, base), which become separate bags.
5. Output a PDF and an interactive web viewer with a step slider.

**Complexity:** medium. This is fully deterministic and was a well-solved part of the pipeline before LLMs. (BrickGPT's raster bottom-to-top ordering is equivalent.)

### 6.6 BOM, pricing and the inventory diff

- **BOM:** group by (part, color). Map to BrickLink and Brick Owl IDs.
- **Price:** from a house price table, or live through the Brick Owl Catalog Cart API (see the sourcing report).
- **Inventory diff:** owned inventory comes from a parts list upload (CSV, Rebrickable, BrickLink XML) or from set numbers expanded through Rebrickable inventories. Missing parts become a purchasable list.

---

## 7. Technology evaluation matrix

| Technology | Suitability | Complexity | License | Commercial use | Maintenance |
|---|---|---|---|---|---|
| LLM to intent JSON (any frontier API, or a local model) | High | Low–Med | Per provider ToS | Yes (paid API) | Prompt and schema upkeep |
| Parametric primitives plus voxelizer (custom) | High for structured objects | Medium | Own code | Yes | Low |
| Greedy brick merging (custom) | High | Low–Med | Own | Yes | Low |
| OR-Tools CP-SAT layout optimization | Med–High (quality, inventory) | Med–High | Apache-2.0 | Yes | Low |
| Connectivity-graph stability (custom) | High | Low | Own | Yes | Low |
| Force-based stability (StableLego-style) | Medium (accuracy) | High | Gurobi commercial, or open LP | Gurobi costly; open LP free | Medium |
| BrickGPT | Low–Med (narrow) | Medium (GPU) | MIT plus Llama 3.2 license | Yes, with conditions | Academic, may stale |
| BrickAnything | Medium (geometry path) | High | **Unresolved** | Unresolved | Unknown |
| Text-to-3D mesh then legolization | Medium–High for organic shapes | High | Varies per model; **Unresolved** | Check each | Medium |
| LDraw format and library | Very high | Low | CC BY 2.0/4.0 | Yes, with attribution | Very low |
| Rebrickable CSVs | Very high | Low | **Unresolved** | Verify | Daily refresh |
| Studio .io (read only) | Low–Med | Low | Proprietary, undocumented | n/a | Format may change |
| Three.js plus instanced meshes | Very high | Low | MIT | Yes | Low |
| Three.js LDrawLoader | High (exotic parts) | Medium | MIT plus CC BY parts | Yes | Low |
| React Three Fiber | High (React UI) | Low–Med | MIT (Estimate) | Yes | Low |

---

## 8. Staged roadmap toward arbitrary text-to-brick

| Stage | Timeline (10–15 h/wk) | Capability | Key tech | Exit criterion |
|---|---|---|---|---|
| **0. Prototype** (this session) | Now | Text → LLM intent JSON (or a rule-based parser fallback) → primitives → voxels → greedy bricks (palette and inventory constrained) → connectivity check → LDraw, BOM, price, layer instructions, 3D viewer | Python or TypeScript, Three.js, LDraw IDs | End-to-end demo for about 6 categories: house, tower, vehicle, animal-ish blocky figure, letters/sign, mosaic |
| **1. Template library** | Weeks 1–6 | 20–40 parametric templates (cottage, castle tower, car, rocket, robot, tree, desk nameplate, pet silhouette), each with tunable parameters chosen by the LLM. Plates and 45° slopes for roofs. | Same, plus CIELAB color quantization | 80%+ of real customer requests map to a template that a human judges acceptable |
| **2. Quality and inventory** | Months 2–3 | CP-SAT layout, weak-link repair, LP force check, Rebrickable set-inventory import ("build from my sets"), interior-color substitution, Brick Owl live pricing | OR-Tools, Rebrickable | ≥95% of generated designs pass stability. The founder builds 10 physically, with no failures. |
| **3. Mesh legolization** | Months 3–6 | Text → 3D mesh (open text-to-3D model, license-checked) → voxelize → layout. Covers organic shapes (animals, characters). Optional BrickGPT or BrickAnything backends for comparison. | GPU inference (hosted or serverless), mesh tools | Organic requests produce recognizable models at 300–1,500 pieces |
| **4. Learned generator** | 6–12+ months | Fine-tune on your own accumulated (prompt → accepted design) pairs plus StableText2Brick (MIT). Validity-constrained decoding with rollback, as in BrickGPT. Expand the part vocabulary (plates, slopes, tiles, SNOT). | LoRA fine-tuning, constrained decoding | Beats the template plus mesh pipeline in blind preference tests |

**Honest assessment:**
- **Stages 0–2 are credible for a solo founder.** They yield blocky but charming, guaranteed-buildable models with exact parts lists. That is enough for a commercial pilot in gift and custom-décor niches: names, houses, pets, logos, mosaics.
- **"Anything you can imagine" at LEGO-set quality** (smooth curves, SNOT, Technic, minifig-scale detail) is **not** achievable near-term by anyone, including the CMU group. Marketing must avoid promising it.
- The defensible moat is the **pipeline plus the inventory-aware sourcing integration plus accumulated design data**, not a model.

---

## 9. Key risks and open technical questions

- **Spatial reasoning of LLMs** for decomposing a request into primitives is fine for simple objects and unreliable for complex ones. Mitigate with templates and few-shot schemas.
- **Color and part availability:** without Rebrickable data, the system may generate part–color pairs that don't exist. Mitigate with a curated palette table.
- **Stability ground truth:** heuristics will have false passes. The founder must physically build sample outputs before taking orders.
- **Licensing:** verify the Rebrickable terms, the Llama 3.2 license if BrickGPT is used, and the license of any text-to-3D model and of BrickAnything.
- **Trademark:** avoid "LEGO" in the product name, domain and model names. BrickGPT's own rename from LegoGPT is a precedent.

## Sources (accessed 2026-12-20)
- https://arxiv.org/abs/2505.05469 ; https://arxiv.org/html/2505.05469v3 ; https://github.com/AvaLovelace1/BrickGPT ; https://huggingface.co/cmu-gil/LegoGPT ; https://avalovelace1.github.io/BrickGPT
- https://arxiv.org/abs/2605.26182 (BrickAnything)
- https://infoscience.epfl.ch/record/189856/files/lego.pdf (Testuz et al.)
- https://history.siggraph.org/?p=210389 (Luo et al., Legolization)
- https://diglib.eg.org/bitstream/handle/10.2312/stag20221256/057-067.pdf (STAG 2022)
- https://ldraw.org/article/218 (LDraw spec) ; https://www.ldraw.org/legal-info ; https://en.wikipedia.org/wiki/LDraw
- https://wiki.ldraw.org/wiki/IO ; https://studiohelp.bricklink.com/hc/en-us/articles/6502277722647-Import-formats
- https://rebrickable.com/downloads/ (not machine-readable to this session) ; https://alexwlchan.net/2025/lego-inventory-spreadsheets/
- https://threejs.org/docs/ (LDrawLoader listed under Addons, Loaders)
- https://www.brickowl.com/api_docs ; https://static.bricklink.com/alpha/default/api_wiki.html
