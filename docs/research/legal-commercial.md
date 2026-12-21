# Legal and Commercial Research (United States): AI Brick-Model Generator and Kit Fulfillment

> **DISCLAIMER: This is preliminary research, not legal advice and not legal clearance.** It was compiled by a non-lawyer research process from public sources on 2026-12-20. Items flagged **[COUNSEL]** need review by a qualified US attorney (IP/trademark, consumer-product safety, privacy) before launch, and several need it before *any* physical sale. Laws and tariff rules change often, so re-verify every citation.

**Access date for all sources:** 2026-12-20. Some government pages (cpsc.gov, ecfr.gov) blocked automated fetching. Where that happened, the claim is marked as coming from a secondary mirror or search snippet. Labels: **Verified** (read on the primary source), **Secondary** (reputable mirror/law-firm/news), **Unverified** (snippet or memory; must confirm).

---

## 0. Risk summary (read this first)

| # | Issue | Risk if ignored | Severity | Mitigation for the pilot |
|---|---|---|---|---|
| 1 | Selling physical kits that are "children's products" | Required third-party testing, CPC and tracking labels; civil penalties; recalls | **High** | Start digital-only, or market kits clearly to ages 14+/adults, and get counsel on classification **[COUNSEL]** |
| 2 | Use of the LEGO name/logo in branding | Trademark claims, takedowns | **High** | Never put "LEGO" in the company, product or domain name; no logo; adjective-only use with ® and a disclaimer |
| 3 | Reselling genuine LEGO parts bought on LEGO.com | Order or account cancellation; supply loss | **Medium-High** | Don't build the business on Pick a Brick resale; route customers to buy directly, or source from BrickLink sellers |
| 4 | User requests for licensed characters/logos (Star Wars, Disney, Nintendo, sports teams, corporate logos) | Copyright/trademark infringement when we *sell* the resulting kit or instructions | **High** | Content filter plus a "generic/inspired-by only" policy; a no-sale rule for third-party IP; DMCA process **[COUNSEL]** |
| 5 | Data/API terms (Rebrickable, BrickLink) | Key revocation; breach of contract | **Medium** | Read and archive the current terms; attribution; caching limits; ask permission for commercial use |
| 6 | Kids using the web app | COPPA violations | **Medium** | General-audience 13+ terms, a neutral age gate, no ad tracking **[COUNSEL]** |
| 7 | Importing compatible bricks from China | Tariff cost swings; CPSC import obligations fall on the importer of record | **Medium** | Buy small quantities from US distributors first; get supplier test reports |

---

## 1. LEGO trademarks and the Fair Play policy

**Source:** https://www.lego.com/en-us/legal/notices-and-policies/fair-play (Verified 2026-12-20).

Key points as published:
- The policy addresses **unofficial websites referring to LEGO products on a non-commercial basis**. It **does not grant commercial-use rights** and does not address product names or "compatible with" statements. A commercial startup therefore **cannot rely on it as a license**. It is best read as a statement of how LEGO views trademark use.
- **The logo must never be used**: "the LEGO logo NEVER be used on an unofficial web site."
- The word mark should be used **as an adjective, not a noun** (never "LEGOs"), in the same typeface as surrounding text, and with **®** each time.
- **No "LEGO" in domain names** (it could falsely suggest sponsorship).
- **Disclaimer required** where the mark appears: "LEGO® is a trademark of the LEGO Group of companies which does not sponsor, authorize or endorse this site." A disclaimer "will not serve to undo an improper trademark use."
- LEGO claims copyright in building instructions, publications and catalog/packaging photos. Limited unaltered extracts are tolerated only for non-commercial commentary.

**Implications for LegoAI**
- **The working name "LegoAI" is high-risk** for a public product and domain. It uses the mark as part of a brand, which is precisely what the policy (and ordinary trademark law) objects to. **Rebrand before any public launch** (e.g., a coined name with no "Lego" or "brick" + "Lego" mash-up). **[COUNSEL]** for a clearance search on the new name.
- Use no LEGO-style logos, red/yellow trade-dress imitation, minifigure imagery or LEGO box/photo assets.

### "LEGO-compatible" language
- Nominative/descriptive use ("compatible with LEGO® bricks") is common in the US. BriqMe, Brick Me, 2nd Brick and BuildaMOC all use a disclaimer. But **LEGO actively litigates this phrase abroad.** In New Zealand, LEGO sued ZURU over "LEGO® BRICK COMPATIBLE" packaging. The Court of Appeal ruled for ZURU in Dec 2025 (descriptive use), and the Supreme Court later let LEGO continue its challenge (Secondary: https://www.rnz.co.nz/news/business/581489/zuru-wins-trademark-battle-against-lego ; https://www.brickfanatics.com/lego-trademark-battle-supreme-court-ruling).
- In the US, LEGO won a default judgment against a California seller of look-alike sets and figures (Secondary: https://www.ppai.org/media-hub/legos-ip-victory-sends-clear-message-to-promo/).
- **Practical rule:** say "compatible with major brick brands" or "works with LEGO® bricks*" in small plain text with a disclaimer; never make it the product name or a headline feature; don't imply endorsement. **[COUNSEL]** on exact packaging and ad wording.
- **Brick shape and minifigures:** basic brick patents have long expired and courts in Canada (2005) and the EU (2010) treated the stud design as functional. **Minifigure shapes remain protected** (EU 3D trademark; a US case found copyright/trade dress infringement) (Secondary: https://en.wikipedia.org/wiki/Lego_clone ; https://news.bloomberglaw.com/ip-law/lego-wins-copyright-trademark-claims-over-minifigure-competitor). **Do not produce or sell minifigure look-alikes.** Use genuine LEGO minifigs or none.

### Independent branding checklist
Coined brand name; own logo and colors; the disclaimer on site footer, packaging and instructions; "independent, not affiliated with the LEGO Group" in the About page and order confirmations; no use of LEGO product photos or instruction layouts.

---

## 2. Reselling genuine LEGO elements (LEGO.com / Pick a Brick)

**Source:** LEGO.com US Terms & Conditions, https://www.lego.com/en-us/page/terms-and-conditions (Verified 2026-12-20).

- The LEGO Shop is "intended for consumers to purchase items for **personal use, not for resale or commercial use**." "**We only sell products to consumers.**"
- Purchase limits are published on LEGO.com. LEGO may cancel orders or accounts for "placing multiple orders, whether under the same or different registration details" to circumvent limits, and "reserve[s] the right to reject, hold, suspend or cancel any account or order."
- **Pick a Brick:** "A large order is any order that has more than 999 of any single piece from Pick a Brick." Large orders go through Customer Service and are accepted only **March 1 to October 31**; LEGO can refuse without explanation (Verified: https://www.lego.com/en-us/service/help-topics/article/what-s-a-large-order-of-lego-pieces-and-how-can-I-place-one). Fan press reports many elements now have per-element caps of 100 or even 10 (Unverified: https://newelementary.com/2025/03/pick-brick-usa-canada-standard-elements.html).

**Implications**
- **Buying on Pick a Brick to resell as kits breaches LEGO.com terms** and exposes supply to cancellation at any time. This is a **contract/supply risk**, not necessarily illegal, but it is not a foundation for a business.
- **The legally cleaner options** are: (a) the Brickoodle model, where the *customer* buys from Pick a Brick using our exported list (Verified that Brickoodle does exactly this: https://brickoodle.com); (b) source genuine parts from **BrickLink/Brick Owl sellers**, who sell to anyone (check each marketplace's terms); (c) use compatible bricks from a wholesale supplier.
- **First-sale doctrine:** reselling genuine items you lawfully bought generally doesn't infringe trademarks if the goods aren't materially altered and you don't imply affiliation. Repackaging *mixed* parts into a new "kit" is a gray area. **[COUNSEL]**

---

## 3. Data sources: Rebrickable API, BrickLink API, LDraw library

### Rebrickable
- Rebrickable blocks automated fetching (HTTP 402), so **we could not read its Terms page**. Secondary sources show: the API needs a free key; it has per-key rate limits; bulk data should come from the **CSV Downloads** page; and the docs point to "our Terms page for restrictions/allowed use of the API and the data it provides" (Unverified/Secondary: search snippet of https://rebrickable.com/api/v3/docs/).
- **Action:** a human should manually read and archive https://rebrickable.com/terms/ and the Downloads page notice before commercial use. Confirm (1) commercial use is permitted, (2) attribution wording, (3) caching/redistribution limits, (4) whether user-collection access via API (user token) may be used to drive a paid product. **[COUNSEL] if terms are ambiguous**; also consider emailing Rebrickable for permission (a founder action, not done here).

### BrickLink API (owned by the LEGO Group since Nov 2019)
- The API manual (Verified: https://static.bricklink.com/alpha/default/api_wiki.html) describes OAuth-style consumer keys from your BrickLink account and **registration of static IP addresses**. Tokens are tied to registered IPs. A Price Guide endpoint gives min/max/avg from current stock or the last 6 months of sales.
- The manual **does not state who may use it** or any commercial terms. A forum report says BrickLink support "only offer[s] the API to Bricklink sellers for use in their Bricklink stores" (Unverified: https://www.bricklink.com/messageThread.asp?ID=309446).
- **Implication:** don't plan on BrickLink price data powering a third-party commercial app without written permission. Using it as a *store owner* (if LegoAI later operates a BrickLink store for fulfillment) appears to be the intended use. **[COUNSEL]**/written confirmation needed.

### LDraw parts library
- The LDraw legal page (Verified: https://library.ldraw.org/documentation/licenses-and-legal/legal-information) says LDraw.org site content is **CC BY 4.0**. The parts library license is in **CAreadme.txt**, and part headers now use **"CC BY 4.0" or "CC BY 2.0 and CC BY 4.0"**. The older "CCAL 2.0" tag is deprecated (Verified: https://www.ldraw.org/article/398.html). The All-in-One Installer is **CC BY-ND 3.0 US**.
- **Commercial use:** CC BY permits commercial use **with attribution**. LDraw asks for "due credit" (and optionally a donation) for commercially used instructions/images. It states renders are not considered covered by part copyright. **Converted files (STL/OBJ/glTF) are derivative works requiring attribution.**
- **Action:** ship an "Attributions" page crediting the LDraw parts library authors with license links. Don't redistribute the Installer in modified form. "LDraw" is a trademark of the Estate of James Jessiman, so don't use it in branding.

### BrickGPT (CMU) code/models
- Released publicly (Verified: https://www.cs.cmu.edu/news/2025/brick-gpt). **Check the repository license and base-model license (e.g., Llama terms) before commercial use.** Not verified here.

---

## 4. Intellectual property in generated designs and user requests

### Copyright in AI-generated designs
- The US Copyright Office's **Part 2 report (29 Jan 2025)** concludes that AI outputs are protectable only where a human contributed sufficient expressive authorship. **Prompts alone are insufficient.** Human selection, arrangement or modification of output can be protected (Verified that the report exists, via secondary summaries: https://copyright.gov/newsnet/2025/1060.html ; https://blogs.loc.gov/copyright/2025/02/inside-the-copyright-offices-report-copyright-and-artificial-intelligence-part-2-copyrightability/).
- **Implications:** (1) Fully AI-generated models and instructions may be **uncopyrightable**, so competitors could copy them and LegoAI's moat cannot be design copyright. (2) In Terms of Service, have users **license** their prompts/uploads to LegoAI and allocate whatever rights exist in outputs, rather than promising exclusive ownership. (3) Human-edited designs (e.g., the founder's manual fixes) may be protectable. **[COUNSEL]** for ToS drafting.

### Trademarked/copyrighted characters and logos in requests
- Requests like "Millennium Falcon", "Pikachu", "my company logo", or "Chicago Bulls" create **infringement risk when LegoAI sells** the resulting instructions or physical kit. Brick sculptures of copyrighted characters can be derivative works, and logos are trademarks. Selling them is distinct from a user's private hobby build.
- **Pilot policy recommendation:**
  1. Detect named franchises, characters, brands and logos (keyword list plus LLM classifier). Steer to generic ("a wedge-shaped starfighter").
  2. **Corporate logo kits only with a customer warranty** that they own or are authorized to use the mark (a standard practice for custom-printing businesses).
  3. Never use third-party IP in marketing or gallery examples.
  4. Publish a DMCA/IP-complaint contact and designate a DMCA agent with the Copyright Office to get safe-harbor protection for user-generated content galleries (17 U.S.C. §512; procedure not verified here). **[COUNSEL]**
- **Personal likeness** (photo-to-portrait features): get uploader consent and represent that the uploader has rights. Some states regulate biometric data (e.g., Illinois BIPA) if faces are processed for identification. Avoid facial recognition. **[COUNSEL]** if photo features launch.

---

## 5. Toy safety: CPSIA, ASTM F963, small parts

### 5.1 Is the kit a "children's product"?
- Under the CPSIA a **children's product** is one designed or intended primarily for children **12 or younger**. CPSC weighs four statutory factors: the manufacturer's statement of intended use (if reasonable), **packaging/marketing/advertising**, whether consumers commonly recognize it as intended for children, and the CPSC **Age Determination Guidelines** (Secondary: 16 CFR 1200.2 via https://www.ecfr.gov/current/title-16/chapter-II/subchapter-B/part-1200 ; CPSC page https://www.cpsc.gov/Business--Manufacturing/Business-Education/Childrens-Products).
- **Construction toys are commonly recognized as children's toys.** A "14+" or "18+" label helps but is **not determinative**. CPSC also considers foreseeable use, price, imagery, colors and where the product is sold. Detailed adult display models with adult-oriented marketing (LEGO's own "18+" line is an example of the approach) are the strongest case for **general-use** status. **[COUNSEL]**: this single classification decision drives most of the compliance cost below.

### 5.2 If it IS a children's product (marketed to ages 12 and under)
| Obligation | Summary | Source |
|---|---|---|
| **ASTM F963-23** mandatory toy standard | Toys manufactured on or after **20 Apr 2024** must meet applicable provisions (16 CFR part 1250). A Dec 2025 amendment to part 1250 exists, and its content was not verified. | Secondary: https://www.govinfo.gov/content/pkg/FR-2024-01-18/html/2024-00741.htm ; CPSC Toy Safety page |
| **Third-party testing** | Must be tested by a **CPSC-accepted lab**. Periodic retesting is generally required (commonly every 12 months, or a different interval under a production testing plan). | Secondary: CPSC FAQ snippets, https://www.cpsc.gov/FAQ/Toy-Safety |
| **Children's Product Certificate (CPC)** | Issued by the **manufacturer or importer** (not the lab), citing each applicable rule and the lab results. Must accompany the product and be furnished to retailers/CPSC. | Secondary: https://www.cpsc.gov/Business--Manufacturing/Testing-Certification/Childrens-Product-Certificate-CPC/ |
| **Tracking labels** | Permanent marks on **product and packaging** showing manufacturer/private labeler, location and date of production, batch/run, and other identifying info "to the extent practicable". Responsibility is on the domestic manufacturer or the importer of record. No third-party lab is needed. | **Verified**: https://www.cpsc.gov/FAQ/Tracking-Label |
| **Lead and phthalates** | Lead substrate limit 100 ppm; lead in paint/surface coatings 90 ppm; 8 restricted phthalates ≤0.1% in children's toys (16 CFR 1307) | Unverified here (well-established; confirm on cpsc.gov) |
| **Small batch relief** | Registered small batch manufacturers (annual registration; capped at **7,500 units** of the product and a gross-revenue cap, statutorily $1M, inflation-adjusted; confirm current figure) get relief only for **"Group B"** rules. **"Group A"** rules (which CPSC lists as including **small parts**, plus lead in paint, among others) always need third-party testing. | Secondary: CPSC small-batch FAQ snippets, https://cpsc.gov/Business--Manufacturing/Small-Business-Resources/Small-Batch-Manufacturers-and-Third-Party- |
| **Kitting genuine LEGO parts** | Whoever assembles and sells a new kit may be the "manufacturer" of a new product, even if each component was compliant. Component test reports from suppliers may support the certificate, but this is not automatic. | **[COUNSEL]**; CPSC component-part testing rule (16 CFR 1109; not verified here) |

**Budget note:** third-party toy testing plus certificates can cost hundreds to thousands of dollars per product (no verified figure found). Every *unique* AI-generated kit is arguably a different product. **This makes per-order custom children's kits economically very hard for a $100–300 budget.** That is the strongest reason to start digital-only or adult-positioned.

### 5.3 Small parts rule and choking-hazard warnings
- **16 CFR 1500.18(a)(9) / part 1501:** toys intended for children **under 3** may not contain small parts. Brick kits must not be marketed for under-3s.
- **16 CFR 1500.19(b)(1):** a toy or game **intended for children at least 3 but less than 6** that includes a small part must carry the cautionary statement (Secondary: https://www.law.cornell.edu/cfr/text/16/1500.19; the label itself renders as an image). The required text is, in substance:
  > ⚠ **WARNING: CHOKING HAZARD**: Small parts. Not for children under 3 yrs.

  "WARNING" is the signal word and "CHOKING HAZARD" the principal-hazard statement (§1500.19(d)). There are format, placement and conspicuousness rules for the principal display panel. Confirm exact layout on eCFR.
- **Internet advertising (CPSIA §105; 16 CFR 1500.20):** when a product requires this warning, **the same warning must appear on the website** wherever the product can be purchased directly (Internet requirements effective Dec 12, 2008) (Secondary: https://www.cpsc.gov/s3fs-public/pdfs/blk_pdf_lrtgafin.pdf ; Federal Register E8-26964).
- **For 14+/adult-positioned kits:** the §1500.19 labeling mandate is tied to the 3–6 age band, so it does not strictly apply. However, **displaying the choking warning voluntarily is best practice** and what major brands do, and it costs nothing. Recommendation: put it on all kits and product pages.

### 5.4 Other product rules to check [COUNSEL]
- **California Proposition 65** (warnings if listed chemicals are present above safe harbors; relevant for imported plastics).
- **State children's-chemical laws** (e.g., Washington, Vermont, Oregon, Maine, NY) with reporting duties for children's products.
- **Registered/permanent labeling** and country-of-origin marking for imported goods (19 U.S.C. 1304).
- **Product liability insurance**: strongly advisable before shipping physical kits (pricing not researched).

---

## 6. FTC consumer protection

| Rule | What it requires | Relevance | Source |
|---|---|---|---|
| **Mail, Internet, or Telephone Order Merchandise Rule (16 CFR 435)** | You must have a reasonable basis to ship within the stated time, or **within 30 days if none is stated**. If delayed, notify the buyer and get consent, or refund. If you can't ship or notify in time, **cancel and promptly refund**. | Custom kits with uncertain sourcing must **state realistic lead times** (competitors quote 2–4 weeks or 5–25 working days). | Secondary: https://www.ftc.gov/business-guidance/resources/business-guide-ftcs-mail-internet-or-telephone-order-merchandise-rule |
| **Consumer Reviews & Testimonials Rule (16 CFR 465)**, effective 21 Oct 2024 | Bans fake or purchased reviews, AI-generated fake testimonials, review suppression, and fake social indicators. Civil penalties up to **$53,088 per violation** (2025 figure). FTC sent warning letters Dec 2025. | Don't seed fake reviews or AI "testimonials". Disclose incentives for reviews. | Secondary: https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers ; https://www.federalregister.gov/documents/2024/08/22/2024-18519/trade-regulation-rule-on-the-use-of-consumer-reviews-and-testimonials |
| **Endorsement Guides (16 CFR 255)** | Influencers and creators must disclose material connections | Relevant if gifting kits to YouTubers | Unverified here |
| **Section 5 deception (AI claims)** | Claims about AI ability ("always buildable", "100% stable") must be substantiated. FTC has pursued deceptive AI claims. | Keep claims accurate. Show real photos of *built* models, not renders presented as built. | Unverified (general FTC principle) |
| **Subscriptions / auto-renewal (ROSCA, state ARLs)** | Clear disclosure, express consent, easy cancellation. The FTC's 2024 "click-to-cancel" rule was reportedly vacated by a federal court in 2025, but ROSCA and state laws (e.g., California) still apply. | Brickit reviewers complain about surprise renewals. Avoid that pattern. | Unverified **[COUNSEL]** |
| **"Made in USA"** | Unqualified claims require "all or virtually all" US content | Don't claim it for kits with imported bricks; "Assembled in USA" requires substantial transformation | Unverified here |
| **Price/discount claims** | "Was/now" prices must be genuine | Promo codes and launch pricing | Unverified |

### Return policies for personalized goods
- **No general federal law requires retailers to accept returns.** The FTC Cooling-Off Rule covers door-to-door/temporary-location sales, not standard online orders (Unverified; confirm). **Custom/personalized items can be sold "final sale"** if the policy is **clearly disclosed before purchase**.
- **Some states require conspicuous posting of a no-refund policy** (e.g., California Civil Code §1723 for retail; applicability to online sales should be checked). Card-network chargeback rules still apply for non-delivery or not-as-described items. **[COUNSEL]** for state specifics.
- **Recommended policy:** digital designs are refundable only if generation fails (the market norm is credit refunds). Physical kits are final sale except for missing/defective parts, which get free replacement (aligns with LEGO's own free missing-parts norm). Make the policy explicit at checkout.

---

## 7. Privacy: COPPA and general data

- **COPPA (16 CFR 312)** applies to sites **directed to children under 13** or with **actual knowledge** of collecting their personal information. The **amended COPPA Rule** was effective 23 Jun 2025, with a **compliance date of 22 Apr 2026**. Additions include separate verifiable parental consent for disclosing children's data to third parties (e.g., targeted ads), written data-retention and security programs, and an expanded definition of personal information. In Feb 2026 the FTC issued a policy statement limiting enforcement for data collected solely for age verification (Secondary: https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule ; https://www.toyassociation.org/PressRoom2/News/2026-News/updated-coppa-rule-requirements-take-effect-april-22.aspx).
- **Risk:** a brick-building app with playful visuals may be judged **"directed to children"** (subject matter, imagery, characters, ads, audience evidence). Photos of children uploaded for portraits are personal information.
- **Pilot recommendations:** position as general-audience/adult (13+ ToS; better, 18+ for purchases); use a **neutral age screen** and block under-13 accounts; no third-party ad trackers; don't store uploaded photos longer than needed; don't send child photos to third-party AI providers without consent. Publish a privacy policy disclosing AI-provider processing (Brickoodle discloses that photos go to a third-party AI provider). **[COUNSEL]**
- **State privacy laws** (e.g., California CCPA/CPRA) have revenue/volume thresholds a pilot is unlikely to hit. Still, publish a privacy policy (California's CalOPPA requires one for sites collecting PII from CA residents; Unverified).

---

## 8. Importing compatible bricks from China

| Topic | Finding | Label |
|---|---|---|
| Base duty | HTS 9503 toys: generally **Free (0%)** MFN | Secondary (tariff calculators, citing 2026 HTS) |
| Section 301 (China) | Additional **7.5%–25%** depending on list placement; construction toys' exact list must be checked on the USITC HTS/USTR | Secondary/Unverified |
| IEEPA tariffs | **Struck down by the Supreme Court (2026)**; refund processes reported | Secondary: https://www.toyassociation.org/PressRoom2/News/2026-News/scotus-strikes-down-ieepa-tariffs-president-trump-issues-new-tariff-proclamation.aspx |
| Section 122 10% surcharge | Effective 24 Feb 2026; reportedly **expired 24 Jul 2026** after the 150-day limit; replaced by new Section 301 measures on many economies (rates reported 10–12.5%, unverified) | Secondary: https://www.kroll.com/en/publications/a-tale-of-tariff-substitution |
| US–China toy relief | Toy Association (29 Sep 2026) reported toys designated "non-sensitive" under a US–China Board of Trade framework, possibly leading to MFN treatment for select toys. **A recommendation, not yet a tariff change.** | Secondary/Unverified |
| De minimis ($800) | Suspended for China/HK since **2 May 2025** and for all countries since **29 Aug 2025**; statutory repeal for commercial shipments effective 1 Jul 2027 (reported) | Secondary: https://www.npr.org/2025/02/05/g-s1-46670/de-minimis-trade-china-temu-shein-trump ; https://www.adn.com/nation-world/2025/08/29/duty-free-no-more-parcels-worth-under-800-no-longer-qualify-for-a-us-tariff-exemption/ |
| CPSC import duties | **The US importer of record is the "manufacturer"** for CPSIA purposes. It must issue the CPC (if a children's product) and ensure tracking labels. CPSC is phasing in **electronic filing (eFiling) of certificates** at import (dates not verified here). | Secondary (CPSC); eFiling Unverified **[COUNSEL]** |

**Bottom line on tariffs:** rates were **highly volatile through 2026**. Model landed cost with a 0–35% duty sensitivity band and re-check the USITC HTS (hts.usitc.gov) and CBP CSMS messages at time of order. **Buying from a US distributor that already imported and certified the bricks shifts importer obligations to them.** This is recommended for the pilot, but get their test reports/CPC.

---

## 9. Recommended compliance path by phase

| Phase | Model | Key legal tasks |
|---|---|---|
| **Pilot (weeks 1–4)** | **Digital designs only**, plus "buy the parts yourself" links (BrickLink/Pick a Brick list export). Optional concierge top-up kits for a handful of adult beta users. | Rebrand away from "Lego"; ToS (13+/18+), privacy policy, disclaimer, attributions (LDraw CC BY); IP request filter; refund policy; confirm Rebrickable terms |
| **Early revenue** | Small physical kits positioned **14+/adult display** using sourced genuine parts or US-distributor compatible bricks | Counsel opinion on children's-product status; voluntary choking warning; Mail Order Rule lead times; product liability insurance; sales-tax registration (not researched) |
| **Scale** | Own inventory, possibly import | Importer CPSIA obligations, testing/CPC strategy, tracking labels, Prop 65, tariff planning, BrickLink store terms |

## 10. Items requiring professional legal advice (consolidated)
1. Clearance of a new brand name (and confirming "LegoAI" must be dropped publicly).
2. Exact wording/placement of any "compatible with LEGO®" statements on site, ads and packaging.
3. Children's-product vs general-use classification of physical kits; testing/CPC strategy; whether each AI-generated variant is a separate "product" for certification.
4. Legality and contract risk of kitting/reselling genuine LEGO parts (Pick a Brick terms, first-sale, repackaging).
5. Rebrickable and BrickLink data/API commercial-use permission.
6. Policy and ToS for third-party IP in user requests; DMCA agent registration; corporate-logo warranties.
7. Ownership/licensing of AI-generated outputs in ToS.
8. COPPA "directed to children" analysis and age-gating design; photo/biometric handling.
9. State return-policy disclosure rules, auto-renewal laws, Prop 65 and state chemical reporting.
10. Import/customs classification, current tariff rates, and CPSC eFiling if importing.

---
*Prepared 2026-12-20. Preliminary research only. Not legal advice. Verify all citations against primary sources before relying on them.*
