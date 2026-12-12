# Inventory and cart: spec (draft for the owner)

Status: a spec, not built. Written 2026-12-12 on the default branch. **It describes two things that are still open draft PRs when this is written** (the public shop and My list, #83 and #84; one catalog item = one product with grouped "kit" cards, #85; shop crossover, #86). Where this spec leans on them it says so. Nothing here changes code, Terms, Privacy or `TERMS_VERSION`.

## 1. What exists today

**Three separate places remember what a household has or wants, and none of them knows about the others.**

| Where | What it stores | Who | Where it lives |
|---|---|---|---|
| The plan's "I have this" and "I have some of it" (the live plan) | `ownedItems` (item ids) and `haveAmounts` (a count per item) inside the plan's answers; changing them rebuilds the plan (the rules engine drops what is owned and lowers the amount to buy) | anyone with the plan link (30-day plan, no account) or an account | The plan's sealed answers, encrypted (`lib/server/crypto.ts`) |
| The inventory editor (`components/InventoryEditor.tsx`, `/plan/<id>/inventory`, `/account/inventory`; API `/api/plans/<id>/inventory`) | Per plan item: status (`have`, `need`, `bought`, `low`), a count, an optional expiry date. `lib/accountData.ts` also turns the old "got" check-offs into `have`. | Accounts only (behind `ACCOUNTS_ENABLED`); the data is saved on the plan | The plan's sealed `inventory` column (shares it with the communications plan entries); no free text |
| The shop's **My list** (PR #83 and #84; "I have this" on the shop rows in #85) | Item ids (`<brand>:shop-list`, `<brand>:shop-have`) in the browser's localStorage | Anyone, no account | Only that browser; never sent to us; **not carried into the plan** |

**What the inventory editor does well:** four honest states, a count, an expiry (for water, food, batteries), encrypted, saved a moment after each change, one row per plan item.

**What it lacks:**
1. **It is accounts-only**, so the households the product is built for (no account, 30-day plan link) cannot keep a purchase list at all.
2. **It does not feed the plan.** Marking `have` or `bought` in the inventory does not rebuild the plan; the plan's own "I have this" does. Two ways to say the same thing, with different effects.
3. **No "chosen" state.** Choosing the Premium generator, then deciding to buy it later, is not recorded anywhere; the level choice lives in `gearChoices`, apart from the item.
4. **No groups.** One flat row per item (the old bundles are now several items; see section 5).
5. **No order or store view.** Nothing says what to buy first, or what is cheapest to buy together.
6. **No link to the shop.** The shop's My list cannot reach the plan or the inventory.
7. Amounts are only a count; "I have 2 of the 4 you need" lives in `haveAmounts`, not in the inventory.

## 2. What "cart" means here (there is no retailer cart)

We do not run checkout, and the only way a person buys is a `/go/<itemId>` link that sends them to a store page for one item. So "cart" must mean **our own shopping list**, kept for the person:

- A **list of items they intend to buy**, each in a state (section 3), grouped, ordered, with our price estimate. Never a price from a store.
- **One tap per item** to the store (the Buy button). No "buy all" button, no multi-item link (section 9).
- **Marking bought is a manual tick.** We cannot know a purchase happened; we do not read store accounts, order emails or browser history.
- A person can **print it or take it to a store** (the plan already prints and the shop list has Print).

## 3. Item states

One small set, used everywhere (the plan, the inventory, the shop):

| State | Meaning | Effect on the plan |
|---|---|---|
| **need** | The plan recommends it and nothing else is known | Offered, with Buy |
| **chosen** | The person picked this item or level to buy (Premium generator, the 5 kit parts they want) | Offered first, with Buy; the other levels of that slot stay one tap away |
| **bought** | They bought it and it has not arrived or been set up | Not offered again; Buy hidden; still counted as "to put away" |
| **have** | They have it (counts for the amount, with a count and optional expiry) | Not offered; the amount to buy drops by the count (today's `haveAmounts`) |
| (**low**) | Kept from today's inventory: have it, running low | Offered again with a note |

`bought` and `have` both stop the plan selling the item (CLAUDE.md: the plan never sells what someone already has). `chosen` is the only new state; it adds no new way to sell, only to remember.

## 4. Grouped items (PR S)

Each old bundle is a kit of single-product items (for example "Earthquake home safety": straps, anchors, the shutoff wrench). The list shows one **card per kit** with its parts as rows, and each part has its own state. Rules:
- The card's summary is computed from the parts ("3 items · 1 you have · about $X to $Y for the rest"); there is no state on the card itself.
- "Add the ones I need" (shop) means: mark every part that is not `have` or `bought` as `chosen`. It never removes.
- Old ids from before the split expand to every part (`lib/catalog/kits.ts`), so saved data keeps meaning the same thing.

## 5. How Essential / Standard / Premium choices persist

Today: `gearChoices[<slot>] = level` in the plan's answers; the engine picks one item per slot, and the shop's level switch is a page parameter that is not saved. Proposal:
- **Plan:** unchanged (`gearChoices`). Marking an item `chosen` at a level sets that slot's `gearChoices` to the same level; the reverse also holds, so the two never disagree.
- **Shop without a plan:** the level is the page's `?level=` and the picks are in My list (browser only). The list stores item ids, so the level is implicit in which item was picked.
- A slot with two `chosen` items at different levels is the same "You have two <slot> picks" warning the shop's My list already shows (PR #86): a nudge, never an automatic change.

## 6. With and without an account

| | No account (30-day plan link) | Account (`ACCOUNTS_ENABLED`) |
|---|---|---|
| States | Kept on the plan, in the sealed `inventory` (same as accounts) | Same, per plan, and visible from every device that signs in |
| Lifetime | The plan's 30 days from last use (`last_used_at`) | Until deleted; export and delete include it |
| Shop's My list | Browser only; one button, "Add my list to my plan", copies it into the plan (section 8) | Same, and the plan's inventory is the single list |

**The inventory stops being accounts-only.** The only reason it was gated was the unfinished accounts track; the data model (a sealed blob on the plan) works for a plan with no account, exactly like check-offs and the communications plan. Gating by account would leave the households we want to serve without it.

## 7. Shop by priority, or by store

- **By priority (default):** the order the plan and the shop already use: safety first (the catalog's phase), then the plan's priority, then id. Never by price or commission (tests already fail if the ranking reads either).
- **By store:** a second view that groups the same list by where each Buy button goes (the host of the item's own link; Amazon search for the rest). It does not change what is recommended. It helps a person who is already in one store, and it is only a view over the existing buy links; it adds no new link and no tracking beyond the existing `/go/` click count.
- A third useful view is **"what is missing from my plan"**: the items that are `need` and not `chosen`, grouped by kit.

## 8. What is stored, and where

- **Stored (all in the plan's sealed `inventory`, encrypted):** per item id: state, count, expiry. **No free text** (the communications plan is the only typed text, and it stays separate). Item ids are validated against the same pattern as today.
- **Not stored:** prices, store names, order numbers, anything from a store. Not in emails or PDFs as Amazon links (rules unchanged).
- **Never in a URL:** the shop list and the plan are never put in a link. A "share my list" link would put choices in the address, so there is none.

### Merging the shop's browser-only My list into a plan (without answers in URLs)
1. The list lives in localStorage as ids. When the person opens their plan (a page that already has the plan's session), a banner offers "Add the 4 items on your shop list to your plan?".
2. The page reads localStorage **in the browser** and sends the ids in a normal `PUT` body to `/api/plans/<id>/inventory` (same-origin, POST/PUT only, never a query string), validated by the same schema. Items become `chosen`.
3. The browser list is then cleared (or kept, if they say so). Nothing is read on the server from the shop; the server never sees the list unless the person sends it.
4. No account is needed; the plan's session cookie is the authorization, as for check-offs. Row-level answers (household size, medical, ZIP) never travel with it.

## 9. Effects on the rules that exist

- **Pathways** (`docs/PATHWAYS.md`): marking `have` or `bought` must keep today's effect (the engine drops the item and its amount); `chosen` adds no new answer, only a memory, so no new pathways row is needed; a `tests/pathways` case should confirm a `chosen` item is still dropped when owned.
- **Levels** (`tests/levels.test.ts`): `chosen` ties to `gearChoices`, so the slot loop already covers it; one new test for "chosen premium, then have it".
- **Affiliate rules:** unchanged. Every Buy goes through `/go/<itemId>`; no Amazon links in emails or PDFs; the disclosure stays next to every group of Buy buttons. The shopping list is **not** a way to send a basket to Amazon.
- **Privacy:** ZIP only, no free text, encrypted, deleted with the plan.

## 10. Amazon's multi-item "add to cart" for affiliates: owner to confirm; **do not build it**

Amazon Associates offers a link that adds several products to a cart in one step. Whether it is allowed for this site (including from a list the visitor built on our pages, and whether it can sit beside our own Buy buttons) is a question about the current Associates Operating Agreement and the program policies, which this spec cannot settle. **Owner: confirm on Amazon's page before anyone builds anything.** Until then: one Buy per item, no "buy all", nothing that opens Amazon with more than one item.

## 11. Build plan, in small PRs (each a draft, each testable alone)

1. **Inventory off the account gate** for plans with a link: same editor on `/plan/<id>/inventory` for everyone; states `have/need/bought/low` as today. (Flag-free; existing data unchanged.)
2. **One list, two views:** the plan's "I have this" and the inventory read and write the same state (a thin adapter: inventory `have/bought` ⇄ `ownedItems`), so there is no second truth.
3. **`chosen`:** the new state, tied to `gearChoices`; the shop's "Add to my list" and the plan's Compare options both set it.
4. **Kit cards in the inventory** (after #85): same card as the plan, with per-part states and the "Add the ones I need" action.
5. **Merge My list into the plan** (section 8): the banner and the one `PUT`.
6. **Store view and print:** a view toggle and a print stylesheet; no new links.
7. **Expiry and low reminders**, if the owner wants them (the accounts track already has opt-in reminders).

## 12. Risks

- **Two truths.** If step 2 is skipped, the inventory and the plan disagree. Mitigation: do step 2 before anything visible.
- **Page weight.** Kit cards add rows; the plan page is at its size limit (see PR #85). Mitigation: the inventory is its own page, not part of the plan page.
- **Overpromising.** "Bought" is a tick, not a fact. Copy must say "mark what you bought", never "we track your orders".
- **Privacy creep.** The list says what a household lacks (a generator, a medical battery). It stays sealed with the plan; health-adjacent items stay out of marketing (CLAUDE.md).
- **The shop's review gate.** In production the shop shows only items the owner marked reviewed; a person's list can name an item later hidden. The list must skip it quietly (My list already does).
- **Amazon policy** (section 10).
