# Pathways: what each answer changes

Every answer changes the plan. Three kinds of change: **products** (what's recommended or held back),
**skills to practice**, and **considerations** (guidance, decisions, warnings). Enforced by
`tests/pathways.test.ts`:

- **Every answer matters:** 87 single-answer changes, each must change the plan and trace to a product,
  a quantity, or a step with a Buy option or official link.
- **Pairwise:** 96 generated households covering all 2,921 pairs of answers. Each must pass
  the rules below and the safety linter.

**The detailed map is generated:** [PATHWAY_MAP.md](PATHWAY_MAP.md) lists, for every input value, the recommendations,
required safety text, references (with their FACTCHECK row), supplies and print changes it leads to, and a coverage
section with flags and gaps. Regenerate it with `npm run pathway-map`; `tests/pathwaymap.test.ts` keeps it in step with
the code. This page is the short version.

Answers are version 2 (owner brief D4, D5, D6). Saved version 1 answers are migrated on every parse
(`migrateAnswers` in lib/answers/schema.ts; tests/migrate.test.ts).

## Rules the tests enforce
**Don't sell what they already have**

| They have | They are NOT offered |
|---|---|
| Portable or standby generator, or solar + battery | Another generator |
| Solar + battery | Solar panels, a second power station |
| A household filter (or both) | Water filters (they're told to test theirs and keep spare cartridges) |
| Only a personal (straw or bottle) filter | Nothing held back: it counts for the go-bag, not the household supply, so the household filter is still offered |
| Standby generator | A well transfer switch |
| Apartment | Any fuel-burning gear or fuel storage (generators, gas cans, propane heater, camp stove, cords, interlock) |
| No pets / no children / no vehicle / no drive destination (public shelter, not sure yet) / not raw land | Pet kit / kids kit / vehicle kit / go-bags / tent |

**Cover what they lack**

| They lack or have | They get |
|---|---|
| Powered medical device | Battery backup, always bought, even on the smallest budget |
| Well, no standby generator | Well transfer switch, offered (shown as "plan for it" if above budget) |
| No household filter + scenario of 14 days or more | Basic water filter offered (on the 2-week list and longer; never on the 3-day list) |
| Anyone | Basics (FACTCHECK BASIC-1 to BASIC-5): manual can opener, heavy-duty trash bags and ties, hygiene and period supplies (3-day list and up); wrench and multi-tool, duct tape and plastic sheeting (2-week list and up). Low-priority (phase 2 or 3), so a tight budget defers them before safety items |
| Anyone | CO alarms and a water container always; power bank, radio, first aid always at least offered |
| Tight budget | Low-cost gallon jugs or refilled bottles instead of 7-gal jugs (upgrade later) |
| Generous budget | Sturdy 7-gal jugs |
| Fallback location but no vehicle | "No car: plan your ride now" and a backup ride; no fuel math |

**Skills to practice (in the Priority list)**

| Answer | If yes | If no |
|---|---|---|
| First aid | Refresh CPR every 2 years | Take a Red Cross First Aid/CPR class |
| Tools / DIY | Do the DIY jobs; electrician for the generator hookup | Have someone show you the gas, water and electric shutoffs |
| Camping (raw land or 30+ days) | Check the gear you own against the list | One practice night "camping" at home |
| Generator, wood stove, well, medical device, filter, pets, kids | A matching practice item (start/refuel safely, ash disposal, switch the pump, time the battery, filter a gallon, carrier drill, meeting-place walk) | — |

**Universal sections: "Your neighbors" and "Skills worth learning"** (every plan; no questions of their own, no products, no quantities; sources in FACTCHECK rows NB-1 to NB-6 and SK-1 to SK-6)

| Answer already given | Changes |
|---|---|
| Apartment | Neighbors "on your floor or near your door"; "ask your building manager where the water shutoff for your home is" |
| Older adult or mobility need, or a powered device | Neighbors: "Ask a neighbor you trust to check on you during an outage" (a gentler check-in line) |
| First aid skill | "Refresh your first aid and CPR training" instead of "Take a first aid and CPR class" |
| A fire extinguisher owned or on the plan's list | The "how to use a fire extinguisher" step (PASS); otherwise it is left out |

The neighbor contacts box is blank and written by hand: the app stores nothing from it. The gas text only says to leave, call from outside and not restore gas yourself; it gives no shutoff steps. "Security" is now "Home security" (its neighbor line moved to "Your neighbors").

**Leaving on foot with a small child** (children's ages already asked; no new question, no gear, no quantities; `SMALL_CHILD_MAX_AGE` = 5 in `lib/rules/constants.ts`; wording in `lib/plan/smallChildren.ts`; sources and the cut lines in FACTCHECK rows KID-1 to KID-6)

| Answer already given | Changes |
|---|---|
| A child aged 5 or younger (any household, any vehicle answer) | In "When you must leave": decide how the child would travel and who would carry what; keep your own go-bag light enough to carry; a "leave now" row (plan for extra time, leave early, before an order if you can). In "Kids & morale": "Carrying and moving kids", a practice walk to the meeting place with the youngest child carried |
| The same, and no vehicle | The "No car: plan your ride now" box adds the same wording and says children need a car seat, booster or seat belt that fits their age and size on every trip, so ask your ride whether they have one |
| Children all 6 or older, or none | None of these lines |

It is not tied to the mobility yes/no answer or to the health consent box. No stroller, carrier or wagon wording: no official source was found.

**Considerations by equipment and space**

| Answer | Consideration |
|---|---|
| Oil heat | Keep the tank above ¼ from Nov–Mar |
| Propane heat | Keep the tank above ½ in winter; supplier's emergency number |
| Wood heat | Chimney inspection, firewood; no propane-heater strategy |
| Storage: garage / basement / shed / closets / other indoor / limited | Where to keep water, food, fuel; basements in flood areas keep things off the floor; limited space starts with 2 weeks |
| No suitable storage | Keep the first 3 days of water and a go-bag; buy the rest as soon as a storm is forecast |
| Has a shed but can't use it for supplies | It's still the place for gas cans and propane, away from the house |
| Preferred approach (stay home, family or friends, another property, hotel or shelter, not sure) | A step for that approach with Ready.gov evacuation guidance (Red Cross shelter finder for hotel or shelter) |
| Approach is a place (UX-5): family or friends → their home; another place I own → second home or cabin, or land with no buildings; hotel or shelter → hotel or motel, or a public shelter. Only "which one" and the distance are asked. Stay home / not sure → the full "where could you go?" question | The destination row below for whichever place it fills in (`destinationForApproach` in lib/answers/schema.ts) |
| Destination: hotel / public shelter / not sure yet | List hotels in different directions / find your nearest shelter / choose a backup destination |
| Destination: family or friends, second property, raw land, hotel (with a distance) | The Evacuation section with fuel math, the route drive and go-bags |
| Personal filter | Pack it in the go-bag (links to EPA water guidance) |
| Each hazard rated moderate+ for the ZIP | Its own prep checklist and if/then steps |

## Adding a new question or answer
1. Add it to the schema and questionnaire. If it changes saved answers, bump `ANSWERS_VERSION` and migrate.
2. Make it change the plan (product tag, skill, or consideration).
3. Add a line to `VARIANTS` and, if it has several values, a field to `FIELDS` in `tests/pathways.test.ts`.
4. Add any "don't sell what they have" or "cover what they lack" rule to the pairwise test.

## Levels (à la carte)
Each gear "slot" has up to three levels. The budget sets the default, and people can switch any slot on the plan page. Each switch rebuilds the plan; quantities still come from the rules, and checklist ticks carry over.

| Slot | Essential | Standard | Premium |
|---|---|---|---|
| Water storage | Gallon jugs / refilled bottles | 7-gal jugs | Stackable water bricks |
| Generator (house) | Small inverter + cans + cord | Dual-fuel inverter + cans + cord | Whole-home standby, installed (replaces cans, cord, inlet) |
| Battery (apartment) | 300–700 Wh station | 1–2 kWh station | 3–4 kWh expandable station |
| Battery (house) | — | 1–2 kWh station | 3–4 kWh expandable station |
| Water filter | Squeeze filter | Gravity bag | Countertop gravity system |
| Two-way comms | FRS walkie-talkies | GMRS radios | Satellite messenger |
| Go-bag (fallback households) | Backpack you own + missing pieces | 30–40 L pack | Pre-packed premium 3-day kit |
| Shelter (raw land) | Tarp kit | Family tent | Canvas bell/cabin tent |
| Vehicle kit (fallback + car) | Basic kit | Jump starter, inflator, strap | Recovery + rooftop cargo kit |
| Food | Bulk staples you store yourself | — | Freeze-dried 25-year food |

**Default level by budget:** under $500 → Essential; $500–5,000 → Standard; $5,000+ → Premium. When a level doesn't fit the remaining budget, the next level down is used. A person's own choice always wins, even over budget.

**Luxury track:** households with $5,000+ and raw land also see a small cabin or insulated shed (no Buy link).

**Tested by:** `tests/levels.test.ts` (each of the 10 households × every slot × every level, 138 rebuilds) and `npm run smoke`, which switches water to Premium on a live server for each household.

## Gap fixes (approved 2026-11-29; docs/FACTCHECK.md GAP-1 to GAP-6)

- **Short on space** (storage "very limited" or "none"): the water slot offers a compact, stackable option at **every** level
  (Essential: stackable cubes, Standard: bricks with a spigot, Premium: bricks), and the 7-gallon and 1-gallon containers are
  not offered. Households with limited mobility keep the light 1-gallon containers (a full brick is 30 lb, PR #16).
  `tests/levels.test.ts`.
- **No vehicle + pets:** carrier or leash by the door, tell whoever gives you a ride, check your transit system's pet rules.
- **Apartment + powered device:** tell building management; plan for elevators being out; the utility's medical-priority list
  when the first step doesn't already cover it. No dosing.
- **No vehicle + limited mobility:** a personal support network, paratransit and the local registry (Ready.gov's disability
  guidance).
- **Infant on formula:** ready-to-feed formula when you can (CDC); short on space, where formula, bottles and diapers fit.
- `tests/gaps.test.ts` covers each one, and checks every new line and link has a FACTCHECK row.

## PR 1: the live plan

- **"I have this" is an answer** (`answers.ownedItems`, catalog ids). The engine drops owned items from the plan, and
  owning one item of a slot (a water container, a generator) covers the slot. The shopping list, the totals, the steps'
  Buy options, the fridge checklist and the PDF all come from the rebuilt plan. Owned items show under "You already have"
  so they can be un-ticked.
- **Checking a step off never changes the plan** (ticks are progress only); `tests/live.test.ts`.
- **Rebuilt in place:** `POST /api/plans/<id>/recompute` keeps the plan id, ticks, owner and consent. It takes the plan
  version the client saw; a stale copy gets 409 with the latest version and list, so two quick taps never overwrite each
  other (the client re-applies its change and retries). Old "I have this" ticks become owned items on the first change.
- Tests: `tests/live.test.ts` (engine, route, version check, consent, other browsers), the "owns a radio" variant and
  an "owned" pairwise field in `tests/pathways.test.ts` (an owned item is never offered), the e2e in `e2e/flow.spec.ts`.

## PR 2: Spending level, stages, "I have some of it"

- **Spending level (dashboard control)** replaces the budget question. Essential / Standard / Premium sets every gear slot's
  default level (`answers.spending`); old budget answers map to a level (under $500 = Essential, $500 to $5,000 = Standard,
  $5,000+ = Premium). There is no budget to fit or exceed: nothing is held back for cost, no "over your budget" note, and
  life-safety gear is always bought. A running total shows the whole list. Needs never change with the level.
- **Stages replace the "how long" question.** Every plan covers 2 weeks. The dashboard lists the shopping list for 3 days and
  2 weeks (each a full list built from the same per-day rules times that many days, so each stage includes the one before)
  and an optional **Go further** (30 or 90 days). Old 30 and 90-day answers open Go further; an old 3-day answer becomes
  2 weeks. Spending, Go further and partial amounts are saved through `POST /api/plans/<id>/recompute` with the same version check.
- **"I have some of it" (`answers.haveAmounts`)**: units per gear line, and "food" = days on hand. The need never changes;
  buy = need - have, never below 0; a line fully covered is never sold. Tests: `tests/amounts.test.ts`, `tests/spending.test.ts`.
- Questionnaire: the duration and budget questions are gone (31 to 29 prompts, 11 screens). The last screen is now "Skills".
- Print: the PDF, fridge checklist and email still show the plan's own horizon. Showing only the default stages there, with a
  "the full plan is online" line, is PR 7 (print and email).

## PR 3: the water filter is a Water-card control

- The "Do you already have a water filter?" question is gone from the questionnaire (29 to 28 prompts, 11 screens). The
  Water card has the control (None, Household, Personal, Both), starting at **None**. Choosing what you have rebuilds the
  plan through `POST /api/plans/<id>/recompute` (same version check), so a household filter you own is never sold and a
  personal filter never stands in for the household one. Old answers keep their value.
- Pathway map: the four values run as real inputs ("Water filter (Water card)"). Tests: `tests/live.test.ts` (route),
  `e2e/flow.spec.ts` (control, reload, question gone), and the existing filter rules in `tests/pathways.test.ts` and `tests/water.test.ts`.

## PR 4: vehicles and the optional bike

- **Vehicle counters** replace the "add a vehicle" chips: how many of each fuel type (gasoline, diesel, hybrid, plug-in hybrid,
  electric; 0 to 6 in all) or **No vehicle**. Nothing is preselected on a new questionnaire (`noVehicle: false` = not answered)
  and the screen won't go on until a count or "No vehicle" is chosen. Answers saved before keep working: no flag, and an empty
  list, mean no vehicle; the stored list (with repeats) and the four old fuel values are unchanged.
- **Plug-in hybrid** (`phev`) is its own value: it counts as a gas vehicle for the trip fuel math and gets one line with the half-tank advice and the charging advice (half charged day to day, full before a storm; PHEV-1 in FACTCHECK); labels appear only when kinds are mixed. Regular hybrids and diesels
  still fuel like gas cars.
- **Bike (optional)** adds the "Getting around" card in People & plans: short trips only, never the evacuation plan, with a bike
  repair and light kit (catalog item `bike-kit`, never offered to someone who owns it). Every new line is in FACTCHECK (BIKE-1 to BIKE-5).
- Tests: `tests/vehicles.test.ts` (9), variants and a pairwise value, pathway map inputs, e2e (counters, 44px targets, labels,
  "No vehicle", blocked until chosen).

## PR 5: space instead of storage

- **The storage question is gone** (11 to 10 screens; 28 prompts). What the home has (basement, garage, shed, set on the home
  screen) plus closets decides where supplies can go (`deriveStorage`). Old storage answers still work and are not rewritten.
- **Short on space** is a switch on the dashboard (`answers.shortOnSpace`). On: compact, stackable water at every level (GAP-3),
  the kit-bin step for infants, and a "Start with your 3-day kit" list first. An old "very limited" or "no suitable storage"
  answer counts as on; turning the switch off clears it. Limited mobility keeps its light containers.
- **The space line** ("Your water and food buckets need about N cubic feet in all. Your 3-day kit needs about M.") is the rules'
  water gallons and bulk-food bucket counts times container sizes (1 US gallon = 0.13368 cubic feet; a bucket = 5 gallons).
  Canned and ready-to-eat food and gear are not counted. SPACE-1 in FACTCHECK; `tests/space.test.ts` has the hand-computed numbers.
- **Kit container:** the home kit tote (catalog item `home-kit-tote`), never offered to someone who owns it or has all of it
  (the go-bag was already a gear slot).
- Tests: `tests/space.test.ts`, route test in `tests/live.test.ts`, variants and pairwise values, pathway map inputs, e2e.

## PR 6: Leaving home, places you could go, raw land

- **The "If you have to leave" screen** now asks: where could you go (pick all: a friend or relative, another home you own, a
  hotel or motel, not sure yet); which would you try first (when more than one); about how far (~10 / ~25 / ~50 / ~120 / 250+ mi,
  with "Most people go tens of miles, not hundreds"); and, with no vehicle, how you would get there (a ride from family or friends,
  public transit, not sure). **A public shelter is never a choice**: it is the backup in every plan. A hotel is its own place and
  is never grouped with a shelter (tested: no sentence puts them together).
- **The first choice sets the fuel math:** the places set the older fields the rules read (`approach`, `evacuation.destination`,
  `distanceMiles`) with `syncEvac`, so the first place and its distance drive the trip fuel. Older answers (approach and destination
  only) still work and are mapped: an old destination becomes a place in the chapter.
- **Leaving home** is a chapter for every household (`leaving-home`, with When you must leave and Getting around): car list
  (with a vehicle), the no-vehicle ride step, a per-person list, documents and medicine reminders (no doses), a step for each
  place picked, **pets checked at each place** (a friend, each hotel, and your county's shelters), the **not sure yet starter list**, and
  **finding an open public shelter** (Red Cross finder). Wording is in `lib/plan/leaveText.ts`; FACTCHECK LEAVE-1 to LEAVE-15.
- **Raw land** moves to a dashboard add-on (`rawLand` plus a separate `rawLandPermission` tick): land you own or have the owner's
  permission to use. The route refuses it without the tick; public land is never offered. An older "raw land" answer still counts.
  No weapons, tactical or bug-out content (tested).
- Tests: `tests/leaving.test.ts` (11), route test, 10 new variants, map inputs, e2e (places, first choice, distance, raw-land add-on).

## Stage tags: what is in the 3-day, 2-week and Go further lists

Each catalog item has a stage tag, the first list it appears in (`stage` in `lib/catalog/seed.ts`, kept in the item's tags as `stage:w2` / `stage:far` in the database, so no column was added). A list includes everything from the shorter lists, and no item appears before its stage (`tests/stagetags.test.ts`).

- **3 days (from day 1, whatever the length):** CO alarms, water containers (and the bladder, bleach, tablets), lights, batteries, weather radio, first aid, fire extinguishers, thermometers, power bank, the 3-day kit tote, the toilet kit; hazard and need kits (winter heat and sleeping bags, powered-device battery, quake, smoke, flood, pet, kids, documents, go-bag, basic vehicle kit, bike kit, cooling fans, FRS radios, window protection in plywood or film); food items are unchanged.
- **2 weeks:** generator, its cord, fuel cans, propane and inlet; power stations; firewood; the water drum; the well transfer switch; sump pump; cooler; camp stove; GMRS radios; tent and tarps; storm panels or shutters; premium go-bag and vehicle kit.
- **Go further:** standby generator, large power stations, solar panel, satellite messenger, water filters (they need the longer plan already), canvas tent, cabin.
- A generator the household owns: its accessories and all of its safety text stay on every list. A recommended generator is not recommended in the 3-day plan (no generator buying advice, fuel math or inlet advice; the back-feed and connection safety rules stay).
- Stage tags are product decisions, not safety claims (docs/BUILD_LOG.md).
- A catalog row with no stage tag (production not re-seeded yet) uses the seed's stage for that item id; an item the seed does not know defaults to 2 weeks, never 3 days (`itemStage`, `lib/catalog/stage.ts`). Re-run `npm run seed` to write the tags.
- A gear choice whose level is on a longer list than the one being built (a standby generator on a 2-week plan) falls back to the next level down, and the slot says so in one line: "The whole-home standby generator is on your Go further list." Never a silent swap.

## PR M: basic kit items (Ready.gov "Build a kit" list)

Eight items with no new question or answer. Seven apply to every household (smoke alarms, whistle, emergency (mylar) blankets, phone cables and car charger, waterproof matches or lighter, printed reference booklet with paper and pencil, mess kit or paper plates, cups and utensils). Once an item is in the plan, "I have this" and `ownedItems` remove it like any other, so the plan never sells what someone already has (`tests/pathways.test.ts`).

- **Local paper maps** (`paper-maps`): tag `!vehicles`. A household with a vehicle gets the paper map from its vehicle kit (the kit specs list one), so it is not offered twice.
- **Fire starter** (`fire-starter`): no gating (owner decision); the spec says outdoor use only, in line with the plan's no-fuel-burning-indoors rules and its "flashlights, not candles".
- **Smoke alarms** (`smoke-alarm`): quantity 1 (a pack). The right count depends on bedrooms and levels, which the questionnaire does not ask, so no number is computed; the spec points to the U.S. Fire Administration placement guidance (linked from the Day 0 section). A computed quantity would go through /change-rules with a sourced constant.
- Stages: whistle, blankets, cables, maps and smoke alarms are on the 3-day list; matches, the reference booklet and the mess kit start at 2 weeks.
- The hygiene kit's spec now includes hand sanitizer. The go-bag checklist's first clothing line is now "Pack a change of clothes and sturdy shoes for each person", followed by "Rain layer, hat, gloves".
- New items carry a review date that shows them as "due" in /admin (see `UNREVIEWED` in `lib/catalog/seed.ts`); the owner reviews them there.

## PR N: free steps (text only)

Four steps in the "this month" list, with no product and no Buy button. Three apply to every household: check satellite texting and try its demo, download offline maps and keep a paper map (in the car when the household has a vehicle, otherwise in the go-bag), and keep printed copies of the plan, fridge checklist and Ready.gov / Red Cross guides. The fourth shows only when a vehicle is an EV (`vehicleFuels` includes "ev"; a plug-in hybrid does not get it): use the vehicle to power a home or devices only as the owner's manual allows, and for a home only through a bidirectional charger with a transfer or isolation system installed by a licensed electrician, followed by the existing never-back-feed rule (`NEVER_BACKFEED`, the first sentence of `TRANSFER_RULE`). `tests/steps.test.ts` requires each step to carry help (a link or a Buy option).

## PR O: premium and professionally installed items

Six standalone items (no slot; no new slot, and no non-product levels), each shown only from its budget tier up (`tests/premium.test.ts`). A household that ticks "I have this" is never offered it again.

- **Backup satellite internet** (`starlink-mini`) and **mesh text radios** (`mesh-radios`): premium, tier 3 and up, no other gate. The monthly plan is in the item's notes (owner only). The Neighbors section keeps its "no gear to buy" rule, so the optional link to the radios from Neighbors is a plain link to the shop, added with the shop (PR Q). No affiliate program is known, so the Buy button is a plain search with no commission.
- **Whole-home battery backup, professionally installed** (`battery-whole-home`): tier 4, houses and townhouses only, with `!owns_generator`, `!owns_standby` (new tag: the household owns a standby generator) and `!recommend_generator`. Solar owners are allowed on purpose (owner decision). It is not inside the generator slot because a slot holds one item per level and the premium level is the standby generator; instead it is never shown to a household the plan already recommends a generator, so the plan never sells two whole-home backup systems. Excludes gas cans, generator cord, propane and the inlet and interlock.
- **Automatic seismic gas shutoff valve** (`seismic-gas-valve`): the `earthquake` tag (moderate or higher ZIP risk) and `house_or_townhouse`; the spec says "If you own your home (renters: ask your landlord)" and "Only the utility turns gas back on".
- **Smart water-leak shutoff valve** (`leak-shutoff-valve`): houses and townhouses; same owner wording.
- **Small UPS for the modem and router** (`ups-router`): tier 2 and up; not a generator and not for medical devices.
- **Jump starter with a built-in power bank**: not a new item. The two vehicle kits that already list a jump starter now say "with a built-in USB power bank".

## Shop by need (/shop, PRs P and Q)

A public, no-account part of the site (no forms, no tracking, no new cookies). It does not read answers and is not part of the plan, so no answer changes it and nothing here changes a plan.

- **Which items:** each need (`lib/shop/needs.ts`) picks catalog items by slot (`group`), hazard tag and a few named ids. Only items that are active, not stale, have a Buy destination, and (in production) carry the "Reviewed for the public shop" mark set in /admin (the `shop:ok` tag; the demo shows all). Nothing in the seed is marked: the owner marks items.
- **Order:** the catalog's phase (safety first), then the plan's own priority, then the id (`lib/shop/rank.ts`, which never sees a price, link or commission; `tests/shop.test.ts` fails if it does or if shuffling them changes the order).
- **Level switch** (default Standard, plain links): slot items show the chosen level, or the nearest lower one if the slot has none; standalone items show when their budget tier fits the level; whatever an item replaces (`excludes`) is dropped.
- **Disclosure** sits above every group of Buy buttons, with the sitewide line in the footer. **Buy links** are `/go/<itemId>` only. No store photos, prices, ratings or reviews. Prices are the catalog's own estimates.
- **Required safety text** is inserted by code where the page involves fuel or a generator (the power outage page: `CO_RULE`, `TRANSFER_RULE`).

### Shop by need: the other four lists, My list and links (PR Q)

Winter storm, hurricane and flood, earthquake, and wildfire and smoke join the first four (eight lists). The winter page inserts `INDOOR_HEATER_RULE` and `CO_RULE` by code. "My list" (`/shop/my-list`) keeps ticked item ids only in this browser (localStorage in try/catch, an in-page copy when storage is blocked), shows them with Buy links, Print and Build my plan, and says it is not carried into the plan; it is not in the sitemap and is blocked in robots. The menu and footer link to `/shop`; each guide has a plain link to its shop list; the sitemap lists `/shop` and the eight lists.

## PR S: one catalog item = one purchasable product

Buy links search the first named model, so a bundled item ("Water-heater straps + gas shutoff wrench") linked to only part of the bundle. Each bundle is now several single-product items (`lib/catalog/kits.ts`), and the screens show them as one group card (a "kit") with the parts as rows. No answer changes; what changes is which items a household sees, with the same gating and the same budget tier, stage and phase on every part of a bundle.

- **Retired ids.** The old ids (`quake-kit`, `lights`, `storage-kit`, …) are no longer catalog items. `LEGACY_PARTS` maps each to everything it became; the answers parser expands saved `ownedItems` (every part owned) and `haveAmounts` (the count carries to each part), the inventory and old check-offs read through the same map, the shop's My list expands on read, and `/go/<old id>` goes to the main part. Expanding twice changes nothing (a part's id is never a retired id).
- **Slot kits.** The vehicle kit (standard and premium levels) and the tent use the engine's bundle mechanism: the level item plus bundle parts (the slot's `bundleFor`), with each level's `excludes` dropping the parts it does not want (the basic kit drops them all; the premium kit drops the road atlas). A level's price is the sum of its parts.
- **New quantity rules.** `lanterns` (constant, 2 per home, FACTCHECK SPLIT-1) and `pets` (the number of pets: a leash and a carrier for each; bowls and waste bags are one set for the household). Everything else reuses `people`, `food_buckets`, `gas_cans` or one.
- **Kept whole** (allowlist in `tests/split.test.ts`, a reason each): sold as one product (pre-packed go-bag, water drum kit, first aid kit, tarp kit, basic vehicle kit), "or" alternatives (window protection, the period supplies line), no Buy link because it is "use what you own" (bedside kit, mobility kit, comfort kit), and everyday consumables with one generic search (hygiene supplies, trash bags with ties, reference booklet with notebook and pencil, AA and AAA batteries: owner decision).
- **Guard test.** `tests/split.test.ts` fails if an item name joins products with "+", "&" or " and " (unless allowlisted with a reason), if an item lists several example models without saying what one kind of product they are, or if an old id has no mapping.

### Shop crossover (PR R)

Pure shop-side help; no answer, no plan change. An item shows "Also helps with: <list>, <list>" (links), computed from the lists (`lib/shop/crossover.ts`), never typed per item; a kit card shows it once for all its parts. My list shows "Covers: <lists>" (the union of the lists its items are on) and two gentle warnings that never change the list by themselves: "You have two <slot> picks. Most households need one." (two items of one slot, each with a Remove button) and "<item> already includes <item>." (the same `excludes` the plan uses, with a Remove button for the included one). Tested with browser storage blocked.

## PR U: child's go-bag, one lantern, optional extras

- **Child's go-bag (`kids-pack`)**: tags `evacuation` and `children`; quantity `child_packs` = the number of children **older than `SMALL_CHILD_MAX_AGE`** (5), one each. A child 5 or younger gets no pack of their own: an adult carries their supplies and the existing small-child wording applies ("keep your own go-bag light enough to carry as well"). A household with only small children is never offered it. It sits in the "Go-bags" card next to the adult go-bag; the adult go-bag items no longer describe a child's pack, so no household is offered two (`tests/optional.test.ts`).
- **Lanterns:** `lights.lanternsPerHome` is 1. A second lantern is **optional** (`lantern-backup`).
- **Optional extras (`optional` on a catalog item; tag `optional` in the database):** never in the default list, total, progress or a card's "N items · M you have · about $X to $Y" line, and they never block "You have everything here". The engine lists them apart (`budget.optional`, `overview.optional`); the card shows them below the required parts, muted ("Optional: …"), each with its own "I have this" and Buy; the shop puts them in an "Optional extras" section at the end and a card's "Add the ones I need" never adds them; the PDF and email mark "(optional)".
- **Earthquake:** the straps, furniture anchors and shutoff wrench stay for quake-zone houses. The automatic seismic gas shutoff valve is optional, under "Extra precautions (optional)", "Installed by a licensed pro", and "Ask your insurer whether it affects your policy" (no claim about discounts).

## Prices and totals (owner decisions, 2026-11-30)

- Every price and total is shown rounded: the nearest $100, or the nearest $10 under $100 ("under $10" for tiny prices). Display only (`roundPrice`, `usd`, `usdRange` in `lib/plan/format.ts`); the engine's values stay exact. Cash on hand is advice, not a price, so it stays exact (`usdExact`).
- One total for a list, everywhere (web, PDFs, fridge sheet, emails): "gear $3,900–$8,200 + food and supplies about $400" (`totalsLine`). `tests/prices.test.ts` checks it for every persona and stage.
