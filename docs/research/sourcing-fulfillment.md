# Sourcing and Fulfillment Research

**Scope:** Where to get LEGO and LEGO-compatible parts for custom, AI-generated kits, and how to fulfill orders at three levels of volume.
**Access date for all sources:** 2026-12-20, unless a different date is noted.
**Method:** Read-only public web research. I contacted no suppliers and submitted no quote forms. Several supplier sites render their prices with JavaScript or block automated fetches (Brickwith, Rebrickable, Brick Fanatics), so I could not read live per-piece prices from them. Those gaps are marked.

**Evidence labels**
- **Verified**: read directly on a primary or official page, or a dated page that cites one.
- **Supplier claim**: the supplier's own marketing statement, not independently tested.
- **Estimate**: my own modeling assumption, with the basis stated.
- **Unresolved**: I could not establish this. Confirm it before you rely on it.

---

## 1. Executive summary

1. **No one source does everything.** Genuine LEGO parts mean paying more and coordinating several sellers (BrickLink, Brick Owl, Pick a Brick). Compatible parts mean China lead times of 3–6 weeks, unclear tariffs, and possible customer pushback on "not real LEGO".
2. **Wobrick's MOC service is the closest thing to a turnkey custom-kit dropshipper.** It quotes against a parts list, has no minimum order on most projects, uses GoBricks parts, offers custom instruction books and private-label packaging, and dropships to end customers (Supplier claim). It does **not** publish prices, it does **not** say it accepts .io or .ldr files, and lead time is about 10–15 business days of production plus 10–15 days of shipping. That is roughly 4–6 weeks from order to doorstep.
3. **Webrick no longer exists as an independent reseller.** GoBricks bought it, it was rebranded as **Brickwith** ("Gobricks Official Shop") on 2026-04-08, and individual parts on the old Webrick site were scheduled to close on 2026-06-01 (Verified, Webrick blog dated 2026-03-30).
4. **Brick Owl has the best automation hook for genuine parts.** Its documented `catalog/cart` API takes up to 300 lots and returns a priced cart plus a count of pieces no store could supply (Verified). BrickLink's API is seller-side only and cannot place purchases (Verified).
5. **Best immediate strategy:** a hybrid that needs no supplier integration.
   - (a) Sell a **digital tier**: model, instructions and a BrickLink/Brick Owl parts list, for customers who build from bricks they already own.
   - (b) For physical kits, **constrain the generator to a curated "house palette"** of about 20–30 part types in 8–10 colors.
   - (c) Hold that palette as founder-owned genuine inventory, bought in bulk from BrickLink and Pick a Brick, and pack kits by hand.
   - (d) Use Wobrick or Brickwith only as a later, quoted experiment for larger or compatible-brick kits.
6. **Trademark blocker:** the working name "LegoAI" conflicts with LEGO's Fair Play policy. It says the trademark "should not be incorporated into an Internet address", must not be used as a noun, and the logo may never appear on unofficial sites (Verified, https://www.lego.com/en-us/legal/notices-and-policies/fair-play/). **Rename before any public launch.**

---

## 2. Supplier-by-supplier evaluation

### 2.1 LEGO Pick a Brick (PaB), lego.com

| Attribute | Finding | Label / Source |
|---|---|---|
| Genuine? | Yes, first-party LEGO | Verified |
| Catalog breadth (North America) | A March 2025 relaunch returned 12,099 "Standard" elements, on top of the "Bestseller" range. Europe and North America now carry roughly the same number of elements. | Verified, https://www.newelementary.com/2025/03/pick-brick-usa-canada-standard-elements.html |
| Per-element prices | US PaB search snippets show element prices of about **$0.06–$0.66**. One snippet showed $0.09 for one element. I could not get a live 2x4 (3001) price because the page is JS-rendered. Prices change without notice: in late January 2026, Australia raised prices on more than 17,000 elements. | Partly Verified (snippets); the 2x4 price is Unresolved |
| Order limits | Up to 999 per element historically. In 2025, about 6,400 NA elements returned with a **maximum of 10 per order**, and some EU elements are capped at 100. LEGO's terms allow it to cancel orders that try to get around limits, for example through multiple accounts. | Verified (New Elementary); LEGO T&C https://lego.com/page/terms-and-conditions |
| Shipping (US) | **$6.95 for orders up to $34.99, free at $35+.** A **$7 service fee applies to orders under $14** per category. Delivery is 3–5 business days, plus 3 for rural areas. Other pages and reports say **Standard elements ship from Denmark and can take up to ~50 business days**. One reader reported a 133-day wait. | Verified, https://www.lego.com/page/shipping-handling; the Standard lead time is a Supplier claim plus anecdote |
| Resale terms | The general lego.com shop terms say the store is for consumers buying **for personal use, not resale or commercial use**. I found no PaB-specific clause. Using PaB as a commercial input is a terms risk, small at hobby scale but real at volume. | Verified (general T&C); how it applies to PaB is Unresolved |
| Missing pieces | Standard LEGO customer service | Estimate |
| API / file upload | None public. Cannot be automated within the terms. | Verified (no API documented) |
| Direct-to-customer | Technically you could ship to the customer's address, but there is no gift or packing-slip control, and parts arrive loose in bags. | Estimate |
| Automation potential | **Low.** Use it manually for restocking the house palette. | Estimate |

**Verdict:** a good source for restocking common genuine bricks in bulk (Bestseller, fast US shipping). Not usable as a per-order fulfillment channel: per-element caps, Standard lead times of up to ~50 days, terms risk, and no API.

### 2.2 BrickLink (owned by the LEGO Group)

| Attribute | Finding | Label / Source |
|---|---|---|
| Genuine? | Mostly genuine LEGO (new and used) from thousands of independent stores | Verified |
| Model | A marketplace. Every store sets its own prices, shipping, minimum order and policies. One order is placed **per store**. | Verified |
| Multi-seller orders | Upload a Wanted List, then use the **Buy page / "Buy All"** with location filters to find the best combination of stores. The older "Easy Buy" does not reliably minimize store count or cost, and has no location filter. | Community-reported, BrickLink forum threads 339413, 374156 (https://www.bricklink.com/messageThread.asp?ID=339413); help page https://www.bricklink.com/help.asp?helpID=1 |
| Wanted List XML | Want > Upload > "Upload BrickLink XML format". Users report pasting the XML works better than uploading the file. `&` must be escaped. Studio and BrickStore can export Wanted List XML. | Verified-ish (help page marked "under construction"), https://www.bricklink.com/help.asp?helpID=207 |
| Typical common-part price | 2x4 brick (3001): about **$0.15** six-month average sale price (Brickranker aggregate). A Eurobricks buyer reported that most bricks they picked averaged **3–25¢**. Common plates and 1x1s are usually at the low end; rare colors and parts cost far more. | Verified third-party aggregate, https://brickranker.com/rankings/pieces/3001/brick-2-x-4; anecdote |
| Shipping per seller (US domestic) | Set by each seller. Expect **about $4–$6 per US store** for a small bubble mailer or box. Great Brick Lab (a Brick Owl store) charges UPS Ground from $10.50 up to 1 lb, with free shipping at $35 for parcels under 16 oz. | Estimate, anchored to https://gbl.brickowl.com/ |
| API | REST plus OAuth 1.0. **Static registered IP required.** Covers seller-side inventory, orders, catalog, price guide, feedback and push. **There is no endpoint to place a purchase.** Community reports say keys are effectively for registered sellers. | Verified, https://static.bricklink.com/alpha/default/api_wiki.html; the seller requirement is anecdotal (forum 309446) |
| Missing pieces | Resolved with each seller, then through BrickLink's dispute process | Estimate |
| Resale restrictions | None for buyers in general. BrickLink is widely used for MOC kit businesses. | Estimate |
| Direct-to-customer | Not practical, because parts come from several sellers. | Estimate |
| Automation potential | **Medium.** You can automate price lookup (Price Guide API) and Wanted List XML generation. Buying stays manual. | Verified (API scope) |

**Verdict:** the main genuine-parts source for odd parts and colors, and the best way to price parts lists. Buying is manual, and 3–6 seller shipments per kit kill margins on small orders. Use it to stock bulk inventory, not to buy per order.

### 2.3 Brick Owl

| Attribute | Finding | Label / Source |
|---|---|---|
| Genuine? | Marketplace for genuine LEGO, plus some other brands | Verified |
| Asking prices (2x4 3001) | New Dark Blue from **$0.168**. Used Yellow from $0.013. Used Dark Red from $0.085. | Verified (asking prices, not sales), https://www.brickowl.com/catalog/771344-48 and related |
| **Catalog Cart API** | `POST /v1/catalog/cart`: up to **300 lots**, quantity 1–10,000 each. Takes a minimum condition and destination country. **Returns `cart_id`, a total in local currency, and `missing`** ("pieces no store could supply"). The end user opens `/catalog_cart_load/CART_ID` to review and push lots into store carts. Quota is **100/day**. `cart_basic` accepts LEGO design IDs plus LEGO color IDs. | Verified, https://www.brickowl.com/api_docs |
| Wishlist API | Create and update lists and lots (needs wishlist permission) | Verified |
| Rate limits | 600 req/min general; per-method daily quotas | Verified |
| Automation potential | **Highest of the genuine sources.** You can price any generated BOM automatically and give the customer (or yourself) a one-click cart. Checkout is still a human step on Brick Owl. | Verified (API); checkout limits are an Estimate |

**Verdict:** use the Catalog Cart API for the **"build from purchasable genuine parts" path**. The app generates the BOM, gets a real total plus a missing count, and hands the customer a cart link. That needs no inventory and no fulfillment. **Unresolved:** whether Brick Owl permits this use commercially or at scale, beyond the 100/day quota. Read its API terms before launch.

### 2.4 GoBricks (Shantou Golds Precision Technology) and Brickwith (formerly Webrick)

| Attribute | Finding | Label / Source |
|---|---|---|
| Genuine? | **Compatible** clone elements. GoBricks makes elements only, not sets, and uses LEGO-style part numbering. | Verified, https://notebook.zoeblade.com/Gobricks.html |
| Quality | The community generally rates it the best clone, "about on par with Lego". Reviewers report some brittleness and stiffness, scuffed tiles, and slight bowing on long thin parts. Some color mismatches with genuine LEGO are expected. | Anecdotal (r/lepin FAQ, Trustpilot webrick.com reviews) |
| How to buy | Historically through third-party agents with variable markups. **GoBricks bought Webrick and relaunched it as Brickwith ("Gobricks Official Shop") on 2026-04-08**, moving from reseller to "official direct-from-factory provider". Webrick individual-parts, custom and MOC-parts services were scheduled to close on **2026-06-01**. Wanted Lists do not migrate. | Verified, https://www.webrick.com/blog/post/webrick-is-evolving-into-brickwith |
| Catalog claims (old Webrick) | "50+ categories, 2,000+ items, 50+ colors" and "50% less than other brands" | Supplier claim |
| Per-piece price | **Unresolved.** Brickwith pages render client-side, so I could not read prices. | Unresolved |
| Shipping | From China. One competitor blog reports 3–4 weeks. Customs fees possible. | Anecdotal, https://www.lumibricks.com/blogs/news/lego-vs-gobricks-review |
| Missing / faulty | Webrick promised free replacement of faulty items ("it's on us") | Supplier claim |
| Services | "Sorting by Part List" (parts delivered pre-sorted, "ready-to-build"), a Part List upload feature, and "Infinite Mode" for stock gaps | Supplier claim |
| Automation | No public API found | Unresolved |

### 2.5 Wobrick MOC Customization (https://wobrick.com/moc-customization)

This is the service most relevant to the "custom kit shipped direct to customer" idea. Everything below is a **Supplier claim** read from the page on 2026-12-20, unless labeled otherwise.

| Attribute | What the page actually says |
|---|---|
| What it is | A custom MOC kit production service. You send a parts list and get a free quote. It supports anything from "single prototypes" to large runs. |
| Parts brand | **GoBricks parts.** If a part is unavailable from GoBricks, Wobrick says it will source "suitable alternatives". It claims compliance with relevant safety standards, with certificates "available on request". |
| Coverage | "70+ standard colors", "30,000+ premium parts", rare-part support, and UV printing on custom parts. |
| MOQ | **"No minimum order quantity for most projects."** |
| File formats | The MOC page **does not list .io or .ldr.** The separate **GoBricks Bulk Upload Tool** on wobrick.com accepts **Studio .csv, Rebrickable .csv, and custom .xlsx/.xls/.csv**, and claims ">95% match rate". **.io, .ldr and BrickLink XML are not stated.** A Studio-exported CSV parts list is the safe input. |
| Pricing | **Not published.** Quote only. |
| Lead time | Production and preparation **10–15 business days**. Out-of-stock items need about 15 days. In-stock order processing about 5 working days. |
| Shipping to US | **Free on US orders of $30+.** Cost below $30 is not stated. Standard shipping takes **10–15 days** and is "tax-inclusive in many regions". Express takes **7–10 days**, and "duties and taxes may apply". The page does not say whether US standard shipping is DDP (duties paid). **Unresolved.** |
| Direct to customer | **Yes. "Worldwide dropshipping"** of custom kits directly to your customers, with no inventory held by you. |
| Instructions / packaging | Custom instruction books. Color boxes, polybags, labels, private-label packaging. |
| Missing parts | A free replacement shipment is sent. |
| Other | Its storefront mainly sells personalized photo brick figures ($20–$80), which suggests a sizable custom-order operation. |

**Assessment:** Wobrick could in principle fulfill **one custom kit per customer order**, shipped directly. That is exactly the long-term model. It has four drawbacks:
- (1) There is no published price, so unit economics cannot be checked without a quote.
- (2) It takes about 4–6 weeks end to end, which is fine for preorders or gifts with notice, and bad for impulse or holiday buyers.
- (3) There is no API, so each order needs a manual email or quote cycle. That might be partly automatable through the upload tool.
- (4) Compatible bricks plus China import means tariff and customs uncertainty, and the "not genuine LEGO" disclosure.

**Next step (needs the founder; I did not do it):** request one quote for a ~150-piece and a ~400-piece generated model. Ask about US DDP, below-$30 shipping cost, per-kit pricing at 1, 10 and 100 units, accepted file formats, and invoice and packing-slip branding.

### 2.6 Mould King, CaDA and other compatible makers

| Maker | Notes | Label |
|---|---|---|
| Mould King | Mainly Technic-heavy sets. Retail example: set 10241, 2,002 pcs, at €146.95, about 7.3¢/piece. Not a loose-parts-to-order supplier. | Verified retail listing, https://www.merlinsbricks.com/sets/mou-10241/ |
| CaDA | A finished-set brand (about €42–€67 sets at an EU retailer). No custom-parts service found. | Verified retail, https://latericius.com/en-eu/collections/cada |
| Generic bulk (Alibaba) | Unbranded compatible bricks sold **by weight: $11/kg (5–99 kg), $10/kg (500 kg+)**. One seller lists **$8.99 per 100 pcs**. Custom logo MOQ 1,000. These are random or limited assortments with uncertain clutch and color consistency. | Supplier claims, https://www.alibaba.com/product-introduction/Competitive-Price-Brand-Plastic-Bulk-Compatible_60817806135.html; https://jingsourcing.com/p/building-blocks-from-china/ |

**Verdict:** these are not useful for per-order custom kits. Generic bulk at about $10/kg (about 2–3¢ per 2x4-sized brick; Estimate, at roughly 2.3 g each) is only relevant if the product moves to big single-color mosaics or sculptures, and quality would need sample testing.

### 2.7 Genuine-LEGO custom production services (benchmark)

**DD Bricks** produces custom sets with genuine LEGO elements:
- "starting at $15 per set with global delivery included"
- most sets fall in "$15–80 per unit"
- a sidebar cites "about $0.28–$0.33 per brick"
- the custom corporate track has a "$10,000 typical minimum, 100+ sets"
- ships from Germany, the USA or Thailand

(Supplier claims, https://ddbricks.com/corporate-gift-ideas/custom-brick-set-production-genuine-lego-elements/ and https://ddbricks.com/post/lego-pick-a-brick-vs-bricklink/.)

**Implication:** about $0.30/brick is a realistic **all-in, B2B** benchmark for genuine custom kits made by a third party. It is not available for single consumer orders.

### 2.8 Kit fulfillment and 3PL options

| Option | Pricing evidence | Fit |
|---|---|---|
| ShipBob | About **$275/mo minimum** (review-site figure); no public rate card | 100+ orders/mo, standardized SKUs only |
| ShipMonk | About **$250/mo minimum** (review-site figure) | Same |
| eFulfillment Service | No setup or minimum; pick fees from about **$2.50/order** | First 3PL option |
| Industry ranges | B2C pick and pack **$2–$3/order**, survey average $3.20, plus about $0.48 per extra item | Benchmark |

Sources: https://fulfill.com/3pl-pricing; https://ecommerce-platforms.com/blog/ecommerce-fulfillment; https://www.efulfillmentservice.com/?p=6597. All are Supplier claims or third-party reviews.

**Critical caveat (Estimate):** standard 3PLs pick **finished SKUs**. A custom kit with 50–150 distinct part lots per order is a **kitting job**, which most 3PLs price as special projects, if they take it at all. Custom-kit fulfillment stays in-house, or goes to a specialist like Wobrick, until the product is standardized into pre-packed "palette packs".

---

## 3. Customs, tariffs and de minimis (US import of Chinese-made bricks)

| Item | Status | Label / Source |
|---|---|---|
| De minimis ($800 duty-free) | Ended for China and Hong Kong on **2025-05-02**. Suspended for **all countries** by a February 2026 order. Made **indefinite** by Federal Register notices on **2026-06-24** (2026-12669 mail, 2026-12670 other modes). Every Chinese parcel is dutiable. | Verified, https://www.federalregister.gov/documents/2026/06/24/2026-12669/indefinite-suspension-of-the-de-minimis-exemption-for-mail-shipments-and-new-postal-informal-entry |
| IEEPA tariffs | Struck down by the Supreme Court in February 2026. Replaced by a **Section 122** 10–15% global surcharge, which **expired 2026-07-24**. | Verified, https://www.americanbar.org/groups/public_contract_law/resources/procurement-lawyer/2026-fall/ieepa-tariffs-struck-down-replacement-tariffs-expired/ ; https://www.whitecase.com/insight-alert/trump-administration-imposes-10-section-122-tariff-plan-replace-ieepa-tariffs |
| Current replacement | Section 301 "forced labor" tariffs of **10% or 12.5%** on 60 economies. A separate Section 301 overcapacity probe covers China. Older 2018–19 Section 301 China lists may still apply. | Verified (ABA summary); the China toy-specific stack is Unresolved |
| China general rate | Reported as **about 30%** in May 2026, during a one-year truce | Secondary source, https://magazine.joc.com/may-4-2026/0059985001777043253/p38 |
| Toy relief | A September 2026 U.S.–China agreement *recommends* better treatment for non-sensitive goods, including toys. **No rates had changed** at the time of the notice. | Verified, https://www.eurofins.com/en/consumer-product-testing/softlines-hardlines/news-articles/us-china-trade-agreement-toys-included-in-tariff-relief-for-consumer-goods-imports/ |

**Modeling assumption (Estimate):** add **25–35% of declared goods value** in duties and fees on China-sourced compatible bricks, unless the supplier quotes DDP. Then run a sensitivity case at 0% (toy relief enacted) and at 50%.

Genuine LEGO bought from US BrickLink or Brick Owl stores, or from PaB Bestseller stock shipped from Illinois, has **no import exposure for you**.

**Unresolved:** whether Wobrick's "tax-inclusive" standard shipping covers US duties.

---

## 4. Supplier comparison matrix

| Source | Genuine | Cost/pc (model) | Coverage | MOQ | Single orders | US ship time | API / file | Commercial restriction | DTC dropship | Automation |
|---|---|---|---|---|---|---|---|---|---|---|
| Pick a Brick | Yes | $0.10–0.20 (Estimate) | ~12k+ elements NA | Fee under $14 | Yes | 3–5 days Bestseller; up to ~50 business days Standard | None | Personal-use T&C | Poor | Low |
| BrickLink | Yes | $0.08–0.15 + $4–6 per store (Estimate) | Near-complete | Per store | Yes | 3–10 days per US store | Seller API only; XML Wanted List | Low | No | Medium |
| Brick Owl | Yes | Similar to BrickLink (Verified asking prices) | Broad | Per store | Yes | 3–10 days | **Catalog Cart API** | Check API terms | No | **High** (pricing and cart) |
| Brickwith (GoBricks) | No | Unresolved; 0.03–0.06 (Estimate) | 50+ colors claimed | Unknown | Yes | ~3–4 weeks | Part List upload | Low | Unknown | Low–Medium |
| Wobrick MOC | No (GoBricks) | Quote only | 70+ colors, 30k parts claimed | None (most) | **Yes** | **~4–6 weeks total** | CSV/XLSX upload; no API | Low | **Yes** | Medium (manual quotes) |
| Alibaba bulk | No | ~$0.02–0.03 by weight (Estimate) | Narrow | Kilos | No | 4–8 weeks | None | Low | No | None |
| DD Bricks | Yes | ~$0.28–0.33 all-in | Broad | ~$10k corporate | No | n/a | Quote | n/a | Yes (B2B) | Low |

---

## 5. Per-piece cost assumptions for the financial model

| Channel | Low | **Base** | High | Basis |
|---|---|---|---|---|
| **Genuine via BrickLink**: parts only, common bricks and plates in common colors | $0.05 | **$0.10** | $0.18 | 3001 average $0.15 (Brickranker); 3–25¢ typical (Eurobricks); plates and 1x1s cheaper (Estimate) |
| Genuine via BrickLink: effective, including inbound shipping for a 300-pc kit bought per order (4 stores × $5) | $0.12 | **$0.17** | $0.25 | Estimate |
| Genuine via BrickLink: bulk-stocked house palette (lots of 500–2,000) | $0.04 | **$0.07** | $0.10 | Estimate. Bulk lots of common parts sell well below single-lot averages. Verify with a real Buy-page run. |
| **Genuine via PaB** (Bestseller) | $0.06 | **$0.15** | $0.25 | Snippet range $0.06–0.66; shipping free at $35+ (Verified); per-part average is an Estimate |
| **Compatible via Chinese supplier** (GoBricks through Brickwith or Wobrick), landed | $0.03 | **$0.06** | $0.10 | Estimate. Base parts price ~$0.04 + 30% duty + freight allocation. Supplier price Unresolved. |
| Third-party genuine custom kit, all-in (benchmark) | — | $0.30 | — | DD Bricks Supplier claim |

**Parts per kit assumptions (Estimate):**
- Small: 100–200 pcs, about 0.4–0.8 lb shipped.
- Medium: 300–500 pcs, about 1–2 lb shipped.
- An average mixed part weighs about 1–1.5 g. A 2x4 brick weighs about 2.3 g.

### Outbound shipping (USPS Ground Advantage)

| Weight | Zone 1 | Zone 5 | Zone 8 | Source |
|---|---|---|---|---|
| 1 lb (commercial, platform rate card effective 2026-06-30) | $7.61 | $8.74 | $10.67 | Verified, https://www.ship.com/post/usps-ground-advantage-vs-priority-mail-2026 |
| 2 lb (commercial) | $7.99 | $9.95 | $12.87 | Same |
| 1 lb / 2 lb retail, Zone 1 | $8.85 / $10.00 | — | — | Secondary, https://www.clickpost.ai/en-us/blog/usps-ground-advantage |

**Packages of 0.5 lb or less:** from 2026-07-12, published commercial Ground Advantage **no longer prices sub-pound packages by the ounce** (Verified, https://help.endicia.com/hc/en-us/articles/20822339724059). Model 0.5 lb at roughly the 1 lb rate.

**Holiday surcharge:** USPS announced a temporary 2026 holiday price change for 0–3 lb Ground Advantage in Zones 1–4 (https://about.usps.com/newsroom/national-releases/2026/0825-usps-announces-temporary-price-change-for-2026-holiday-shipping-season.pdf). The amount is Unresolved.

**Model base (Estimate):** **$8.75** for a 0.5–1 lb kit, **$10.00** for a 1–2 lb kit.

### Packaging (Estimate)

| Item | Cost |
|---|---|
| Corrugated mailer box (about 8×6×4) | $0.60–$1.00 |
| Zip or poly bags, 4–8 per kit at $0.03–0.05 | $0.20–$0.40 |
| Instructions printed at home, 8–20 pages color | $0.80–$2.00 (or digital only: $0) |
| Label, sticker, insert card | $0.20 |

**Total base: $2.25** (range $1.50–$3.50).

### Payment and platform fees

| Fee | Rate | Source |
|---|---|---|
| Stripe | **2.9% + $0.30** per successful domestic card transaction | Verified, https://stripe.com/pricing |
| Shopify plans | Basic **$39/mo** ($29/mo billed yearly); Grow $105 ($79); Advanced $399 ($299) | Verified, https://www.shopify.com/pricing |
| Shopify Payments online cards | 2.9%+30¢ (Basic), 2.7%+30¢ (Grow), 2.5%+30¢ (Advanced) | Same |
| Shopify third-party gateway surcharge | **2%** Basic, 1% Grow, 0.6% Advanced | Same |

**Recommendation:** use Stripe Checkout directly from the custom web app. There is no monthly fee, and the app needs a custom configurator anyway, which Shopify does not provide.

**Worked example (Estimate), medium 300-pc genuine kit from house inventory:**

| Line | Cost |
|---|---|
| Parts (300 × $0.07) | $21.00 |
| Packaging | $2.25 |
| Shipping | $10.00 |
| Stripe on a $79 price | $2.59 |
| **Variable cost** | **$35.84** |

That leaves about **$43 gross contribution** before labor (about 45–75 minutes of picking and packing by hand) and before payment for design and AI compute.

---

## 6. Recommended fulfillment architectures

### 6.1 Orders 1–10 (weeks 1–4): concierge, founder-packed, genuine parts

**Order intake:**
- The customer gets a generated design, BOM, price and preview in the app.
- Payment goes through a Stripe Checkout link.
- Position it as a **preorder** with a 7–14 day ship estimate.

**Parts validation:**
- Automated: check every BOM line against the house palette inventory table (part ID plus color, LDraw/Rebrickable IDs mapped to BrickLink).
- Manual: the founder reviews the design and instructions by building it **digitally**, in Studio from the exported .ldr.
- For the first 3 orders, also do a physical test build.

**Sourcing:**
- Pre-buy the house palette with about $150–$200 of the budget.
- It covers about 20–30 part types (1x1 to 2x4 bricks and plates, a few slopes and tiles) in 8–10 colors: black, white, red, blue, yellow, green, tan, light and dark bluish gray, reddish brown.
- Buy it as bulk lots from US BrickLink stores, plus PaB Bestseller orders of $35+ for free shipping.
- Off-palette parts are bought per order from BrickLink, only when an order justifies it.

**Substitution:**
- The generator is **palette-constrained**, so substitution is mostly unnecessary.
- Otherwise use a rules table: same-color equivalent combinations (e.g., 1x4 = 2×1x2), then the nearest-color fallback with customer approval.

**QC:** count parts per bag with a digital gram scale (weight check against the expected BOM weight), plus a checklist.

**Packaging:** numbered bags by build stage, a printed or digital instruction link, and a mailer box.

**Delivery:** USPS Ground Advantage labels from Pirate Ship or a similar platform at commercial rates.

**Missing-piece resolution:**
- The customer submits a form with part and color.
- The founder mails the parts in a plain envelope (about $1–$2) from inventory.
- Budget about 3% of orders for this.

| Manual | Automatable now |
|---|---|
| Picking and packing, physical QC, buying stock, the missing-part mailer | BOM, pricing, inventory check, instructions PDF, Stripe link, label creation, order status emails |

**Also launch the zero-fulfillment digital tier:**
- "Build it from your bricks": instructions plus an inventory diff showing what you are missing.
- "Buy missing parts": a BrickLink XML or Brick Owl cart link.
- It validates demand and pricing at **no inventory risk**.

### 6.2 10–100 orders per month: semi-automated in-house kitting

**Intake:** the web app with Stripe, an order queue in the database, and an auto-generated **pick list sorted by bin location**.

**Validation:** an automated buildability and stability check, plus a palette check. A human only reviews flagged designs, such as large overhangs or uncommon parts.

**Sourcing:**
- Keep bins sized from sales data.
- Automated reorder points produce a weekly BrickLink Wanted List XML and PaB lists.
- The Brick Owl Catalog Cart API supplies price checks.
- Test **one** Wobrick or Brickwith order for oversized kits or a "budget compatible" SKU.

**Substitution:** solver-level. The generator re-runs with current stock levels as constraints, so the design is always fulfillable from on-hand inventory. This is the "inventory-aware" feature applied to the business's own stock.

**QC:** weigh bags against the expected weight (±2%). Spot-photograph each bag set.

**Packaging:**
- Standardize box sizes, 2–3 SKUs.
- Print instructions in batches, or go digital first with an optional printed booklet upgrade.

**Delivery:** batch label printing. A part-time helper is optional at about 60+ orders/month.

**Missing pieces:** a self-serve form that **auto-checks against the order BOM** and queues a replacement envelope.

| Manual | Automatable |
|---|---|
| Picking, packing, and weekly purchasing approval | Everything else, including reorder lists |

**Labor estimate:** 30–45 min per kit, so 100 orders is about 60 hours a month. **That exceeds the founder's 10–15 hours a week**, so this tier needs either a helper or outsourced kitting.

### 6.3 100–1,000+ orders per month: outsourced kitting plus standardized modules

There are two viable paths. They can be pursued in parallel.

**A. Compatible-brick dropship (Wobrick, Brickwith, or a similar GoBricks-based kitter):**
- An API-like integration: an automated CSV parts-list export in their upload format, sent per order or in a daily batch.
- DTC shipping with branded inserts. The supplier carries the replacement policy.
- Requirements: a negotiated per-kit price, a DDP arrangement, a QC sample protocol (order 1 in 50 to your own address), and a 4–6 week lead time expectation, offset with a "ships in X weeks" promise.

**B. Genuine modular kitting through a 3PL:**
- Redesign the generator to compose models from **pre-packed "palette packs"**. For example, a 250-pc pack of standard parts in one color family, which is a normal SKU a 3PL can pick.
- Only a small "custom bag" of up to 20–40 specialty parts is kitted in-house, or by a kitting-capable 3PL.
- Cost: about $2–$3 pick and pack plus storage, at the $250–$275/mo minimums of ShipBob or ShipMonk.

**Common to both paths:**
- Automated stability and buildability gates.
- Automated instructions.
- Customer-service macros.
- Chargeback and fraud tooling through Stripe Radar.
- **Manual work:** supplier management, QC audits and exceptions only.

---

## 7. Best immediate strategy and remaining uncertainties

**Strategy (weeks 1–4, within $100–$300):**
1. Launch the **digital tier** first (instructions plus parts list plus inventory diff, $5–$15). It needs zero fulfillment and tests willingness to pay.
2. Offer **physical kits only from a founder-owned genuine house palette** (about $150–$200 of stock), with the generator constrained to that palette. Price kits at $39–$99, preorder.
3. Use **Brick Owl Catalog Cart** and BrickLink XML as the "buy the parts yourself" path for designs outside the palette.
4. Request **one Wobrick quote** for a sample generated model, to test the dropship economics for month 2+.

**Remaining uncertainties:**
- Real bulk prices for the house palette. Run a BrickLink Buy-page test on the actual list before purchase.
- PaB live prices and caps for the chosen parts.
- Wobrick pricing, DDP and file formats.
- Brickwith per-piece prices.
- Whether the Brick Owl API terms allow commercial cart generation.
- The current Section 301 tariff stack on HTS 9503 from China.
- Rebrickable data license terms (see the technical report).
- LEGO trademark exposure: rename the company and product, and use the "compatible with LEGO® bricks" adjective style only.
- **CPSC children's product rules** if marketed to under-12s. Kits containing small parts need choking-hazard warnings. Market to 14+ or adults initially to reduce exposure. Label: Estimate; needs legal review.
