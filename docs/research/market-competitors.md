# Market and Competitor Research: AI Brick-Model Generation

**Status:** Preliminary desk research. **Access date for all sources:** 2026-12-20 (fetch timestamps showed 2026-12-20/21 US time).
**Method:** Read-only public web research (vendor sites, app store listings, official press releases, news, arXiv). No contact with any vendor.

**Evidence labels used throughout**
- **Verified**: seen directly on the primary source (vendor's own page, official listing, paper, or government page).
- **Advertised**: a claim the vendor makes about itself that we could not test (for example, "real LEGO pieces" or "checks every connection").
- **Unverified**: comes from a secondary source (directory, news, forum, search snippet), or the primary page could not be fetched.

> Rebrickable.com returned HTTP 402 (it blocks automated fetching), so every Rebrickable claim below comes from secondary sources and is marked accordingly.

---

## 1. Executive summary

1. **The "text/photo to custom brick set" category already exists, with at least four live commercial players** (2nd Brick, BriqMe, Brickoodle, BrickForgerAI) and several apps. Two of them already ship physical kits (2nd Brick with genuine LEGO parts, BriqMe with compatible bricks). LegoAI is **not first to market** on generation or fulfillment.
2. **None of the generators we found advertise inventory-aware generation**, meaning designing a *new* model under the constraint "use only, or mostly, the bricks I own". The tools that are inventory-aware (Brickit, Rebrickable) only *match existing designs* against your parts; they do not generate new ones. This is still the clearest whitespace.
3. **Price anchors exist.** BriqMe charges $5 + $0.11/part for compatible bricks (a 100-part set is $16). 2nd Brick kits start at $36.10 for 111 genuine pieces, with Studio Pro at $25/month. Brickoodle charges $14.99 for 10 design credits and does not sell bricks. Brickit Pro costs about $35–70/year.
4. **Demand signals are real but indirect.** LEGO reported record 2025 revenue (+12%). Circana reports building sets +18% globally in 2025 and adult (18+) toy buying as the fastest-growing US segment. Crowdfunded fan designs routinely sell 20k–35k units per model (BrickLink Designer Program Series 8). A photo-to-brick app (Brick My World) raised about $150k from about 1,550 backers on Kickstarter, yet its shipped app is rated 2.2/5, which shows demand can outrun technical quality.
5. **Recommended initial market:** *Alternate builds from existing inventory* (a digital product for AFOLs and parents with bulk brick bins). Offer an optional "missing-parts top-up" kit as the upsell, and test *personalized gifts* as a second channel. Rationale in §6.

---

## 2. Competitor profiles

### 2.1 2nd Brick (2ndbrick.com)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Turns a written idea, photo or logo into a custom set with a 3D model, instructions and a kit price based on live LEGO piece prices. You can buy that exact kit. | Verified, https://2ndbrick.com |
| Audience | One-off gifts, builders designing their own sets, corporate gift teams | Verified, same |
| Capabilities | AI "Studio" plus a human design service; 25–5,000 pieces; no minimum order; 3D design emailed in 12–24 h with no payment required for the design. Directory listing says it connects to MCP clients. | Verified (site); MCP is Unverified (https://huntscreens.com/products/2nd-brick) |
| Generation method | Not described. The site links to a "Design engine source" on GitHub. | Verified that it is not described |
| Genuine vs compatible | "Built from real LEGO pieces", with the disclaimer "Not affiliated with or endorsed by the LEGO Group" | Advertised |
| Inventory-aware | **No** (for the user's own bricks). Availability is checked against supplier stock at checkout. | Verified |
| Physical fulfillment | Yes, made to order: review, pack, ship | Verified |
| Pricing | Kits from $36.10 (111 pcs). Example kits are $451.94 (2,750 pcs) and $741.92 (2,319 pcs). Studio is free to try; Studio Pro is $25/month (directory says 500 credits). Large/XL commissions need a design deposit. | Verified (site); credits Unverified |
| Delivery | Design in 12–24 h; no shipping times published | Verified |
| Strengths | Genuine parts, live pricing, both AI and human design, corporate channel | |
| Weaknesses | Genuine parts make kits expensive (about $0.16–0.32/pc in the examples); no published lead time; no "use my bricks" mode | |
| Differentiation opportunity | Inventory-first generation and lower-cost compatible kits; transparent lead times | |

### 2.2 BriqMe (briqme.com)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Sentence, drawing or photo to a 3D model (rotatable, can be taken apart), parts list and step-by-step instructions. About 20 minutes per build. | Verified, https://briqme.com |
| Audience | Gift buyers; personal subjects (homes, pets, places) | Verified |
| Generation method | Not disclosed. Claims to "place every brick and check every connection". | Advertised |
| Genuine vs compatible | **Compatible bricks**; "Independent service. Not affiliated with the LEGO Group." | Verified |
| Inventory-aware | **No** mention | Verified absence |
| Physical fulfillment | Yes; ships to 65 countries; shipping included, import fees not | Verified |
| Pricing | US price is $5.00 + $0.11/part (100 parts = $16.00). Other destinations range from $4.50–22.00 per set plus $0.09–0.15/part. First build free plus 5 free credits; credits $1 each in packs of 5/10/25. A new set uses about 2.5 credits and a change about 0.35. | Verified |
| Delivery | Physical sets typically arrive in 2–4 weeks | Verified |
| Strengths | Very low, transparent per-part pricing; cheap iteration; global shipping | |
| Weaknesses | Compatible bricks (a turn-off for purist AFOLs); slow delivery; no owned-inventory mode | |
| Differentiation opportunity | **The closest analog to LegoAI.** Beat it on inventory awareness, "build from my bin plus a top-up", US-domestic speed, and stated build-quality guarantees | |

### 2.3 Brickoodle (brickoodle.com)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Photo (person, pet, object) or one-sentence idea goes to "Brick Bot", which produces a 3D brick model with instructions, or a flat 1×1 tile mosaic. Also has a free browser Studio for building by hand. | Verified, https://brickoodle.com |
| Audience | Families and gift-givers; hobbyists wanting models or wall mosaics | Verified |
| Generation method | Photos are sent to a third-party AI provider. The site warns AI designs may need adjustment for real-world stability. About 15 min for a 3D build, about 1 min for a mosaic. | Verified |
| Genuine vs compatible | Parts list uses exact LEGO element IDs, meant for purchase on LEGO Pick a Brick | Verified |
| Inventory-aware | **No** mention | Verified absence |
| Physical fulfillment | **None**: "Brickoodle never sells or ships bricks." Users upload the list to LEGO Pick a Brick and pay LEGO. | Verified |
| Pricing | $14.99 one-time for 10 credits; good 3D build or mosaic = 1 credit, high-quality 3D = 3 credits; credits refunded for failed builds. Example brick cost: $76.20 for a 431-piece build; mosaic tiles about $62 (10 in) or $115 (15 in). | Verified |
| Strengths | Asset-light (no inventory or CPSC exposure as a seller of bricks); honest about stability limits | |
| Weaknesses | Customer must assemble the order themselves; depends on Pick a Brick stock and purchase limits | |
| Differentiation opportunity | Shows that a **digital-only, Pick-a-Brick-routed** model is viable. LegoAI can copy that low-risk path and add owned-inventory subtraction. | |

### 2.4 BuildaMOC (buildamoc.com)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Marketplace selling physical kits of fan-designed MOCs, plus custom branded kits for businesses | Verified (search snippets of buildamoc.com pages); https://brickset.com/article/54343 |
| Audience | AFOLs; corporate clients (1,600+ business projects, 500,000+ kits, 700+ clients) | Advertised, https://buildamoc.com/pages/for-business |
| Generation method | Human designers (no AI) | Verified |
| Genuine vs compatible | "Original LEGO® elements" | Advertised |
| Inventory-aware | No | |
| Physical fulfillment | Yes. Ready-to-ship kits go out in 1–3 working days; others take 5–25 working days to prepare, plus shipping. | Advertised (FAQ snippet) |
| Pricing | Per kit. Designers receive at least 10% of each sale. Large-scale corporate projects have a $3,500 minimum. | Advertised |
| Strengths | Proven fulfillment of genuine-part kits at scale; B2B revenue | |
| Weaknesses | Static catalog; no personalization below the corporate tier | |
| Differentiation opportunity | Personalization for consumers at a price below BuildaMOC's corporate minimum | |

### 2.5 Brickit (brickit.app, iOS/Android)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Scan a pile of bricks with your phone; it identifies parts and suggests builds with step-by-step instructions. "Find brick" highlights where a part is in the photo. | Verified, https://apps.apple.com/us/app/-/id1477221636 |
| Audience | Families and kids with mixed bins (rated 4+) | Verified |
| Generation method | Computer-vision recognition matched against a **pre-made idea catalog**. It does not generate new designs. | Verified (catalog-based) |
| Inventory-aware | **Yes** (scan-based), but limited | Verified |
| Physical fulfillment | No | |
| Pricing | Free with "Brickit Pro" in-app purchases; US listing shows $6.99/month and a range of $34.99–$69.99/year | Verified |
| Rating | 4.5/5 from about 23K ratings (US) | Verified |
| Complaints | Pieces must be spread thinly (needs a big floor); misidentification; color intentionally ignored; mostly small builds; **cannot filter to "builds I have all the parts for"**; suggestions include missing pieces; subscription auto-renew complaints (EU listings) | Verified (US reviews); renewal complaint Unverified (search snippet of EU listing) |
| Differentiation opportunity | Generate **new** designs that use the inventory, with color awareness and a "100% buildable" guarantee, plus a buy-missing-parts option | |

### 2.6 Rebrickable (rebrickable.com)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Crowdsourced database of LEGO sets and parts; MOC hosting; instruction sales. Founded 2011 by Nathan Thom; more than 200,000 MOCs and about 2.2M users as of 2026. | Unverified, https://en.wikipedia.org/wiki/Rebrickable |
| "Build with what you own" | Users record their sets and loose parts. The site computes a **build-match %** for sets and MOCs, showing parts owned versus missing, plus a "Build this MOC" feature. Collections can be synced from Brickset. | Unverified, https://learn.microsoft.com/connectors/rebrickableip/ ; https://brickset.com/article/26571/tutorial-synchronising-your-collection-with-rebrickable |
| Generation method | None. Matches against human-designed MOCs and official sets. | Unverified |
| Inventory-aware | **Yes (matching only)** | Unverified |
| Physical fulfillment | No; buyers source parts (export to BrickLink/Brick Owl) | Unverified (Wikipedia) |
| Pricing | Free core; paid instruction sales; one designer reports a **10% Rebrickable fee** on MOC sales; Pro/Designer plans exist | Unverified, https://bricknerd.com/home/mastering-rebrickable-a-guide-to-sharing-mocs-and-instructions-1-10-25 |
| Strengths | Huge catalog, trusted by AFOLs; API and CSV data that LegoAI may depend on | |
| Weaknesses | Requires tedious inventory entry; matches only existing designs; partial matches usually leave missing pieces | |
| Differentiation opportunity | Rebrickable answers "what existing designs can I build?". LegoAI would answer "design me *X* from what I have". **Partner, don't fight**: import Rebrickable collections as the inventory source (subject to its terms; see legal file). | |

### 2.7 BrickLink Studio (bricklink.com, owned by the LEGO Group)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Free, closed-source desktop CAD for brick models with an instruction maker and renderer; uses the LDraw format. Lets users order the needed parts on the BrickLink marketplace. | Unverified (https://wiki.ldraw.org/wiki/Studio ; download aggregators). The official page rendered no content. |
| Ownership | The LEGO Group acquired BrickLink on 26 Nov 2019 | Verified, https://www.lego.com/aboutus/news/2019/november/lego-bricklink |
| Audience | AFOL designers | |
| Generation method | Manual (no AI generation found) | Unverified |
| Inventory-aware | Partial: price/availability and wanted-list export against the marketplace | Unverified |
| Physical fulfillment | Indirectly, through the BrickLink marketplace (genuine used/new parts) | |
| Pricing | Free | Unverified (multiple secondary sources) |
| Differentiation opportunity | Studio is the expert tool. LegoAI is for people who *cannot* use CAD. Export to `.io`/`.ldr` so power users can refine in Studio. | |

### 2.8 BrickGPT / LegoGPT (Carnegie Mellon, 2025)
| Field | Finding | Label / source |
|---|---|---|
| What it is | Research model that generates physically stable brick structures from text. First preprint was May 2025 as "LegoGPT", renamed BrickGPT in v3. | Verified, https://arxiv.org/abs/2505.05469 ; https://www.cs.cmu.edu/news/2025/brick-gpt |
| Method | Autoregressive LLM fine-tuned for next-brick prediction; StableText2Brick dataset (47k+ structures, 28k+ objects); physics-based stability check with rollback; text-driven coloring; demonstrated manual and robotic assembly | Verified (arXiv / CMU) |
| Limits | Only 8 standard rectangular brick types in a 20×20×20 grid (secondary report); early versions lacked hobbyist-style instructions | Unverified, https://www.techradar.com/... ; https://www.dezeen.com/2025/05/29/legogpt-ai-model/ |
| Availability | Code, dataset and models released; public demo | Verified (CMU news) |
| Inventory-aware / fulfillment | No / No | |
| Implication | A credible open baseline for **stable** voxel-style generation, but the narrow part vocabulary means it can't express detailed models. LegoAI could use it, or its stability-check idea, as one component. Check the license before commercial use. | |

### 2.9 Additional players found

| Name | What / method | Genuine vs compatible | Inventory-aware | Fulfillment | Pricing | Source / label |
|---|---|---|---|---|---|---|
| **BrickForgerAI** | Prompt to `.ldr`, parts list and PDF instructions. "Voxel" mode (mesh to bricks, 1 credit) and "Detailed" beta (LLM build plan plus own engine for slopes, windows, wheels, SNOT; 2 credits, refunded if unstable). Has a marketplace ("Discover"). | Not stated | No | No | Credit-based; $ not shown | Verified, https://www.producthunt.com/p/brickforgerai/brickforgerai-2 |
| **Brick My World** (CJStuds, Inc.) | iOS 3D scan/photogrammetry of a real object to brick model; PDF instructions, `.ldr`, BrickOwl wishlist | Parts sourced via BrickOwl (genuine marketplace) | No | No | Free app; IAP $3.99–16.99. Kickstarter about $152k from about 1,550 backers (Dec 2024). | App: Verified, https://apps.apple.com/us/app/brick-my-world/id6739494216 (rating **2.2/5, 13 ratings**; scans "mush"). Kickstarter: Unverified (Kicktraq snippet) |
| **Brick Me** (brick.me) | Photo to personalized **mosaic kit**; free Creator web app; 50-color palette | **Compatible** ("does not use LEGO bricks") | No | Yes; dispatch in 1–2 business days (US: NJ/AZ) | 3×4 baseplate mosaics from $89.99–169.99; +2% for designs with more than 25 colors; build about 45 min per baseplate | Verified, https://brick.me/ |
| **LEGO Mosaic Maker 40179** (official) | Photo upload to grids, using 4,500 1×1 plates in 5 colors | Genuine | No | Yes (LEGO) | $79.99 US | Verified listing; "Retiring soon" tag on several regional pages, https://www.lego.com/en-us/product/mosaic-maker-40179 |
| **Etsy/Fiverr custom designers** (e.g., Kloniko, Brick Your Face; Fiverr MOC designers) | Human-made custom minifigs, mosaics, MOC designs/instructions | Mixed | No | Some | About $9–235 per listing in search results; a Fiverr custom minifig design was about $50 with 3-day delivery | Unverified (search snippets), e.g. https://www.etsy.com/shop/Kloniko |
| **BrickLink Designer Program** (LEGO) | Crowdfunded production of fan MOCs | Genuine | No | Yes | Set prices vary | Series 8 top seller "Dustmark Keep" had 35,321 pre-orders; all 5 models >20k. Unverified (fan press), https://www.brickfanatics.com/updated-lego-bricklink-series-8-sales-numbers-dustmark-keep-shoots-past-30k |
| **Webrick designer program** | MOC instruction/kit marketplace; claims no commissions (3–5% + $0.30 payment fees) | Compatible kits | No | Yes | | Advertised, https://www.webrick.com/designer-program |
| **"Prompt-to-Parts"** (D. Noever, arXiv Dec 2025) | LLM + tools to generate LDraw assemblies with more than 3,000 parts; Python library | n/a | No | No (no physical builds confirmed) | Research | Verified, https://arxiv.org/abs/2512.15743 |
| **Meshy "brick figure"** | Free photo to 3D-printable brick-style figure | 3D-printed, not bricks | No | No | Free / Meshy plans | Unverified (search result), https://www.meshy.ai/creative-lab/brick-figure |

**Missing-piece fulfillment incumbent:** LEGO offers **free** replacement parts for missing pieces from sets (https://www.lego.com/service/replacement-parts/missing, Verified that the service exists; terms vary by country). BrickLink and Brick Owl cover paid single-part sourcing. This makes "missing-piece fulfillment" a weak standalone business.

---

## 3. Evidence of demand

| Signal | Figure | Source / label |
|---|---|---|
| LEGO 2025 results | Revenue +12% to DKK 83.5bn; consumer sales +16% vs toy market +7%; operating profit DKK 22.0bn; demand "among both children and adults". **No adult share disclosed.** | Verified, https://www.lego.com/en-us/aboutus/news/2026/march/the-lego-group-delivers-record-results-in-2025-driven-by-strong-brand-and-innovative-portfolio |
| Global toy market 2025 (Circana G12) | Value +7%; **building sets +18%, sixth consecutive year of growth**; nearly 40% of European consumers bought toys for themselves or another adult | Verified (Toy Association repost, 27 Jan 2026), https://toyassociation.org/PressRoom2/News/2026-News/global-toy-industry-rebounds-in-2025-as-sales-rise-7-percent.aspx |
| US toy market 2025 | $30.3bn, +6% (Circana, via secondary). Adult 18+ toy sales reported +25% in H1 2026 and the largest contributor to growth. | Unverified (secondary), https://massmarketretailers.com/circana-u-s-toy-sales-rebounded-in-2025 ; https://www.emarketer.com/content/kidult-toy-sales-growth-adult-collectors-2026 |
| US building-set category size | One secondary source says $4.3bn (+15%) for 2025; table garbled | **Unverified. Do not use without the Circana primary.** |
| Fan-designed sets at scale | BrickLink Designer Program Series 8: all 5 sets >20k pre-orders, top 35,321; Series 6 total 105,381 | Unverified (Brick Fanatics) |
| AI photo-to-brick crowdfunding | Brick My World: about $152k, about 1,550 backers (Kickstarter, Dec 2024) | Unverified (Kicktraq snippet) |
| Brickit adoption | about 23K US App Store ratings at 4.5 | Verified |
| Rebrickable community | about 2.2M users; >200k MOCs | Unverified (Wikipedia) |
| Media interest in AI LEGO generation | Wide coverage of LegoGPT (Tom's Hardware, Fast Company, TechRadar, Dezeen, The Register); BuzzFeed piece on a custom set generator | Verified that coverage exists |

**Search interest (Google Trends):** not retrieved, so no figure is given. **Reddit:** our searches did not surface specific r/lego threads on AI generators. Community sentiment seen on Eurobricks is mixed: some skepticism that AI can match playability and build experience (https://www.eurobricks.com/forum/forums/topic/199127-lego-and-ai, Unverified).

**What the evidence does and does not show:** it shows a large, growing hobby with adult buyers and proven willingness to pay for *fan-designed* sets. It does **not** show measured willingness to pay for *AI-generated* designs. The best direct data point (Brick My World) shows backers will fund the idea, while app reviews show disappointment when output quality is poor.

## 4. Customer complaints observed (verified from listings/reviews)
- **Suggestions requiring parts I don't have** (Brickit); no "only fully buildable" filter. This is a direct case for LegoAI's inventory constraint.
- **Recognition errors and impractical scanning** (Brickit needs a large floor; Brick My World scans "mush").
- **Small or simple ideas only** from large collections (Brickit).
- **Color ignored** (Brickit, confirmed by the developer).
- **Paying for instructions feels unfair** when output quality is uncertain (Brick My World reviews).
- **Subscription auto-renewal surprise** (Brickit EU review; Unverified).
- **Structural instability of AI designs** (Brickoodle warns about it; BriqMe and BrickForgerAI advertise stability checks and credit refunds, which implies failures are common).
- **Slow delivery** for custom physical kits (BriqMe 2–4 weeks; BuildaMOC 5–25 working days to prepare).

## 5. Pricing models in market
| Model | Examples | Price points |
|---|---|---|
| Per-design credits | BriqMe ($1/credit; about $2.50 per new set), Brickoodle ($1.50/credit; 1–3 per build), BrickForgerAI (1–2 credits) | $1.50–4.50 per design |
| Subscription | 2nd Brick Studio Pro $25/mo; Brickit Pro $6.99/mo or about $35–70/yr | |
| Per-part kit pricing | BriqMe $5 + $0.11/part (compatible) | 100 parts = $16 |
| Genuine-part kits | 2nd Brick from $36.10/111 pcs; example about $0.16–0.32/pc | |
| Instructions only | Brick My World $3.99–16.99; Rebrickable MOC PDFs (designer-set; about 10% platform fee) | |
| Mosaic kits | Brick Me $89.99–169.99; LEGO Mosaic Maker $79.99 | |
| Corporate | BuildaMOC large projects from a $3,500 minimum | |

## 6. Market gaps, barriers, and recommended initial market

### Gaps
1. **Generative design constrained to the user's own inventory.** No competitor found does this. Matching-only tools (Brickit, Rebrickable) are the nearest.
2. **Hybrid "own + buy" optimization**, meaning "design X, minimize purchase cost given what I own". Nobody advertises it.
3. **Budget-constrained generation** ("under $75"). Competitors price *after* design; none we found take a budget as an input constraint (2nd Brick prices live, but we saw no budget input).
4. **Trustworthy buildability.** The market expects failures (refund-on-failure policies). A visible stability check plus a "tested build" badge would differentiate.
5. **Fast US-domestic fulfillment** of small custom kits (BriqMe takes 2–4 weeks).

### Barriers to entry
- **Technical:** reliable generation beyond voxel shapes is hard. Even CMU's model is limited to 8 brick types, and competitors refund failed builds.
- **Inventory capture friction:** scanning is error-prone and manual entry is tedious. Importing a Rebrickable collection or entering owned *set numbers* (which expand to parts lists) is the pragmatic path.
- **Supply:** genuine parts are expensive and Pick a Brick is consumer-only with purchase limits. Compatible bricks bring color/quality variance and import tariffs.
- **Regulatory:** physical kits are toys with CPSIA exposure (see legal-commercial.md).
- **Incumbent risk:** the LEGO Group owns BrickLink/Studio and could add AI generation.
- **Low switching costs:** competitors can add an inventory feature quickly. The moat must be quality plus data (user inventories, build feedback).

### Recommended initial market
| Option | Verdict | Why |
|---|---|---|
| **Alternate builds from existing inventory** | **Primary** | The unique differentiator; digital-first means no inventory, low capital and minimal CPSIA exposure; validated pain (Brickit reviews); can be sold to AFOLs and parents with bulk bins. Monetize with credits/subscription. |
| Missing-piece top-up (attached to the above) | **Upsell, not standalone** | Standalone competes with free LEGO replacement parts and BrickLink. As an add-on ("you're 14 parts short; order them for $6") it is natural. Route through BrickLink/Pick a Brick links first; self-fulfill later. |
| Personalized gifts | **Secondary test** | Highest willingness to pay and an emotional purchase, but crowded (BriqMe, 2nd Brick, Brickoodle, Brick Me, Etsy), and generation quality for likeness is hard. |
| Hobbyist custom kits | Later | Requires fulfillment ops and toy compliance |
| Digital instructions only | Included in primary | Low price points ($4–17) and a skeptical audience |
| Corporate gifts | Later / opportunistic | High ticket (BuildaMOC $3.5k minimum) but needs a human-design sales process |

**Pilot suggestion (4 weeks):** free tier plus paid credits for "build X from my sets", where inventory is entered as owned LEGO set numbers. Offer a manual "top-up parts" concierge for a small number of orders (bought on BrickLink and resold as a curated *service*; check the terms first). Target adult builders (14+/18+ positioning) to keep the CPSIA scope narrower.

## 7. Unvalidated assumptions
1. Users will pay for *AI-generated* designs (not just fan/human designs). There is no direct WTP data; Brick My World's 2.2/5 rating is a warning.
2. Users can and will enter their inventory (set numbers or Rebrickable import) with acceptable effort.
3. Models built from a *random* owned inventory will be satisfying (color mismatch and missing key parts may make them look poor).
4. LegoAI can produce stable, recognizable models from a broad part vocabulary at acceptable compute cost.
5. Rebrickable/BrickLink data terms permit LegoAI's intended commercial use (not verified; see legal file).
6. Adult (14+/18+) positioning is credible enough to avoid children's-product classification for physical kits (requires legal review).
7. Compatible-brick quality is acceptable to target customers; AFOL purists may reject it.
8. The US building-set market size, the AFOL share of LEGO sales and Google Trends interest were **not** established in this research. No figures should be quoted for them.
9. Competitors' advertised claims ("real LEGO pieces", "checks every connection", 2–4 week delivery) were not tested.
10. The LEGO Group will not launch a competing AI generator within the pilot horizon.
11. Kickstarter figures for Brick My World and BrickLink Designer Program sales come from secondary trackers and fan press, not the platforms themselves.

---
*Prepared 2026-12-20. Preliminary desk research; figures marked Unverified must be re-checked before external use.*
