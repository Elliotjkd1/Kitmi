# Business plan summary (internal)

The interactive version, with an editable financial model, is in `business-dashboard/index.html`. This file holds the narrative plus the customer-interview script.

## Problem
People with brick collections (adults with bulk bins, parents whose kids have outgrown their sets) don't know what to build with what they own. Existing tools either match pre-made designs (Brickit, Rebrickable) or generate designs that ignore your collection (2nd Brick, BriqMe, Brickoodle). Custom kits are slow (2–4+ weeks) or expensive.

## Solution
Describe anything in a sentence and get a buildable design. It can be built from your own bricks, from your bricks plus exactly the missing pieces, or as a complete kit, with a transparent price and step-by-step instructions.

## Customers (hypotheses to test)
1. **Adult builders with mixed bulk bricks** (primary): want new, original builds; price-sensitive on parts; value "uses what I have".
2. **Parents** with outgrown sets: want new activities from existing bricks; buy the occasional small kit.
3. **Gift buyers** (secondary): a personalized build for a person or pet. Highest willingness to pay; most competition.

## Products and price points (model defaults)
| Product | Price | Contribution (model) | Notes |
|---|---|---|---|
| Digital design + instructions | $9 (test $4–9) | ~$5–6 after $3 acquisition | Near-zero marginal cost with the local parser |
| Missing-parts top-up | $29.99 | ~$8 | Minimum order price needed; can't stand alone (LEGO replaces missing set parts free) |
| Complete kit | $45–95 | $14–29 (31% target) | House-stock genuine parts, founder-packed |

## Unit economics (from the prototype engine, house-stock profile)
A 119-piece castle costs $9.04 in parts, $7.88 in labour (31.5 min at $15/h), $8.60 in shipping and $3.75 in packaging and instructions. With fees and a $10 acquisition cost, the price comes to **$59.99** for a **$18.41 (31%) contribution**. Parts are only 15% of the price. Fixed per-order costs dominate, so kits below ~$45 cannot reach 30%. Full table: dashboard → Unit economics.

## Go-to-market
Organic short-form video of real builds ("I typed a sentence and built it"), Reddit and fan forums within their self-promotion rules, campus and friends, and a waitlist landing page. No paid ads until organic conversion is measured. 12 content ideas are in the dashboard.

## Operations
Orders 1–10: founder-packed from a small genuine house palette bought in bulk *after* pre-orders, shipped via USPS Ground Advantage. Payment through hosted Stripe links only once the legal checklist is done (BACKLOG B22/B23). The prototype's checkout is simulated.

## Key risks
Willingness to pay for AI designs is unproven; voxel-style looks may disappoint; physical builds are untested; toy-safety classification for physical kits; trademark (name). Full list: dashboard → Risks.

## 4-week validation plan
Week 1: name check, build 5 designs physically, 3 videos. Week 2: 15 interviews. Week 3: 10 concierge offers, buying stock only against paid orders. Week 4: measure and decide. **Go criteria:** ≥3 paid orders from people who aren't close friends, ≥25% realised kit contribution margin, ≤40 min per kit and ≤15 h/week, and ≥4 of 5 showcased designs building without fixes.

## Customer interview script (15–20 min)
Rules: ask about past behaviour, not hypotheticals; don't pitch until the end; take notes on exact words.
1. Tell me about the bricks you have now. Roughly how many? Sorted? Where did they come from?
2. When did you last build something that wasn't from instructions? What happened?
3. What do you do when you want to build something specific but don't know if you have the parts?
4. Have you used Brickit, Rebrickable, BrickLink Studio or a custom-kit site? What did you like or dislike?
5. Have you ever bought individual parts (BrickLink, Pick a Brick)? How was it?
6. Last time you bought a brick set as a gift: for whom, how much, why that one?
7. *(Show the prototype.)* Type something you'd want. What's your reaction to the result?
8. Which would you choose: design only, design + missing pieces, or full kit? What would you pay for each?
9. What would stop you from using this?
10. Can I contact you when the first version is ready? (Record consent; store nothing sensitive.)

Score each interview: owns ≥ 500 pieces (y/n), unprompted pain (y/n), chosen product, stated price, follow-up consent.
