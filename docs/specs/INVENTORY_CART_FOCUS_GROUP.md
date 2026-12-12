# Inventory and cart: simulated focus group

> **This is a simulation, not research.** Eight invented households react to the spec in `INVENTORY_CART.md`. The reactions are my best reading of how people like these tend to behave; no real person said any of it. Use it to sharpen questions, not to decide. The last section lists five questions to test with real households in the soft launch.

The idea shown to each household: a shopping list that is yours, grouped ("Earthquake home safety: 3 items"), with each item marked need, chosen, bought or have; one Buy button per item; your plan updates when you mark something; a list started in the shop can be added to your plan with one tap; no account needed; nothing about your list is sent to a store.

## 1. Someone living alone
- **Likes:** one list, short, no "family" words; ticking "I have this" and watching the total drop.
- **Worries:** "do I have to make an account?" (no); "will it keep nagging me?" (no reminders unless they ask).
- **Would do:** tick what they own in one sitting, buy two or three things, never open it again for months.
- **Spec impact:** the 30-day lifetime must be said plainly next to the list ("kept for 30 days after you last open it"). Default view: the short list.

## 2. Parents of a young child
- **Likes:** the "Add the ones I need" on a card; seeing everything for the car or the go-bag together.
- **Worries:** the child's items are missing (a child's pack is only a suggestion today); too many rows on a phone while holding a toddler.
- **Would do:** use it one-handed at night; need the collapsed cards and big targets.
- **Spec impact:** the kit cards stay collapsed on phones; a "kids" group is worth asking about (open question 5 in the owner's list for PR S).

## 3. An older couple with a powered medical device
- **Likes:** the power items grouped; "installed by a licensed pro" shown plainly.
- **Worries:** getting it wrong with the device; a battery they bought "for the oxygen machine" that is not enough.
- **Would do:** print the list and go through it with a pharmacist or the device supplier; call a family member.
- **Spec impact:** printing must be good; health-adjacent items stay out of any marketing (already a rule); the list must never imply a product is medically adequate. A line to the device maker is the plan's job, not the shop's.

## 4. Tight budget
- **Likes:** "about $X to $Y for the rest" on each card; seeing the cheapest level first.
- **Worries:** being pushed up to Premium; hidden fees; the list becoming a wish list they feel bad about.
- **Would do:** mark `chosen` only on the Essential items, buy one thing a payday.
- **Spec impact:** show the running total of what is **chosen** (not the whole plan); keep Essential the visible default for this household; never sort by price (already a test) but let the person filter by level.

## 5. Apartment renter
- **Likes:** items that fit a flat; no generators shown to them.
- **Worries:** items they cannot install (a gas shutoff valve, a whole-home battery) shown anyway; storage space.
- **Would do:** skip the "installed" items quickly; ask the landlord about one thing.
- **Spec impact:** the shop cannot know it is an apartment; "renters: ask your landlord" wording and the "Build my plan to skip what you cannot use" button matter more than any list feature. The inventory should hide installed items for a plan that is an apartment.

## 6. Rural homeowner with a well
- **Likes:** power, water and fuel grouped; the generator hookup card ("inlet, interlock, cord") with the electrician note.
- **Worries:** the list treating a generator inlet like a normal purchase; buying the cord before the inlet is installed.
- **Would do:** make a list, take it to the electrician, buy the rest from a farm store.
- **Spec impact:** the list needs a **store view** that is not only online retailers ("buy locally" items are already marked); order within a kit should put the installed part first.

## 7. EV owner
- **Likes:** short, practical; items that charge phones from the car.
- **Worries:** home-power ideas that need an installer; confusing "vehicle-to-home" with "plug it into a wall".
- **Would do:** mark the car items `have` quickly; ignore the generator cards.
- **Spec impact:** the EV step in the plan carries the never-back-feed rule; the list must not make that step look like a product to buy. Tags (not a new question) decide what shows.

## 8. Someone who came only to shop
- **Likes:** the shop lists by need, the disclosure beside the Buy buttons, nothing to sign up for.
- **Worries:** "what do you earn from this?" (said on the page); that the list vanishes when the tab closes.
- **Would do:** tick five things, tap Buy on two, leave. Might come back from a bookmark.
- **Spec impact:** the browser-only list is the right default; the "Add my list to my plan" banner is the bridge, shown only after they build a plan, never before (no pressure). The cost is that they may lose the list: say where it lives ("kept in this browser").

## What several of them shared
- Short wins: collapsed cards, one tap per item, big targets.
- "Bought" and "have" are different in people's heads; both stop the plan selling the item, so keep both.
- Nobody wanted a "buy all" button; two said it would feel like pressure.
- Everyone wanted to know **who sees the list**: say "only you" wherever it appears.

## Five questions to test with real households in the soft launch
1. **Without a plan,** what do you do with a shop list: buy now, print it, bookmark it, or ignore it? (Decides how much the browser-only list is worth.)
2. **When you mark something "bought",** what do you expect to happen next: a reminder to put it away, an updated plan, nothing? (Decides whether `bought` needs its own follow-up.)
3. **Does a grouped card** ("Earthquake home safety: 3 items") help you buy faster than a flat list, or do you open every card anyway? (Decides default collapsed vs open on phones.)
4. **Do you want us to remember what you chose** if you come back in two weeks, and what would make that feel safe or not? (Decides the account vs 30-day link balance.)
5. **How would you want to see what you still need:** by what matters most, by store, or by room? (Decides the second view.)
