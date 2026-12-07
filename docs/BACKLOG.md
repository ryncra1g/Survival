# Product, UX & feature backlog

Living document and open backlog. Source: the owner's "Product, UX & Feature Improvement Log" v0.1
(November 21, 2026), plus items added since. This is the to-do list to return to when resuming a session.

**Working rules (from the owner's log).** A suggestion is not an approved requirement. Preserve explicit owner
decisions. Keep future-phase ideas separate from current scope. Mark entries Updated or Superseded rather than
overwriting them. Nothing here authorizes merging PRs, applying migrations, creating hosting accounts, choosing
the final name, or other owner-reserved decisions.

Entry types: **Owner request** (Ryan asked for it), **Assistant recommendation**, **Product direction**, **Open question**.

---

## 0. Status at a glance (updated November 22, 2026)

| ID | Item | Priority | Status |
| --- | --- | --- | --- |
| **DB-03** | **Dashboard with tabs, account / settings menu and an inventory page to come back to** | **High** | **Open (new)**; **Decided (D2, D9, D10 (tabs Overview / Inventory / Report in Batch D))** **Built behind ACCOUNTS_ENABLED (Batch D): tabs, account menu, inventory, places, reminders.** |
| UX-31 | Three different totals for the same shopping list | P1 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-32 | Start page says answers are saved only in this browser | P2 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-33 | Front page lists a budget question that no longer exists | P2 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-34 | Privacy and Terms show template placeholders | P2 | **Suggested** (UX pass 2026-11-30) |
| UX-35 | With accounts on, the plan has two tab bars | P2 | **Deferred** (owner, 2026-11-30) |
| UX-36 | Reminders tick leaves out the day-1 email | P2 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-37 | Lighthouse performance under 95 on the landing page | P2 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-38 | Disclaimer appears three times on a plan screen | P3 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-39 | Expand all / Collapse all above the reassurance on Do now | P3 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-40 | Evacuation callout repeats its first sentence | P3 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-41 | Some answers and consent boxes sit below the first screenful | P3 | **Deferred** (owner, 2026-11-30) |
| UX-42 | Share menu overlaps the bottom bar; Menu repeats its actions | P3 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-43 | Toddler household gets no child item in Start with these 3 | P3 | **Deferred** (owner, 2026-11-30) |
| UX-44 | Home-type screen scrolls sideways at 125%+ text size (28 of 80 focus-group participants) | P1 | **Suggested** (UX pass 2026-12-06) |
| UX-45 | Shopping-list rows squeeze the item name and split price ranges across lines | P2 | **Suggested** (UX pass 2026-12-06) |
| UX-46 | A household that wants a small start sees only the 2-week total | P2 | **Suggested** (UX pass 2026-12-06) |
| UX-47 | The sample plan has no thumb-reachable "Build my own" | P2 | **Suggested** (UX pass 2026-12-06) |
| UX-48 | 12 "Details" buttons are 36 px wide | P2 | **Suggested** (UX pass 2026-12-06) |
| UX-49 | Compare options is 16.7 phone screens long | P2 | **Suggested** (UX pass 2026-12-06) |
| UX-50 | The waiting screen has no heading (axe page-has-heading-one) | P3 | **Suggested** (UX pass 2026-12-06) |
| UX-51 | At 768 px the plan is a stretched phone layout (lines about 105 characters) | P3 | **Suggested** (UX pass 2026-12-06) |
| UX-52 | Choice cards align their text differently (Power and vehicles) | P3 | **Suggested** (UX pass 2026-12-06) |
| UX-53 | A multi-hazard first step is titled "your area's biggest risks" without naming the hazard | P3 | **Suggested** (UX pass 2026-12-06) |
| LP-01 | Top-right profile / product menu | High | Open (folded into DB-03); **Decided (D9)** **Built (Batch A, claude/launch-a-shell).** |
| LP-02 | Remove the eyebrow line above the headline | Medium | **Done** (branch `claude/headline-copy`) |
| LP-03 | New headline: "Get what you need. Know what to do." | High | **Done as working copy** (branch `claude/headline-copy`) |
| LP-04 | Short supporting line | High | **Done as working copy** (branch `claude/headline-copy`) |
| LP-05 | Sticky sample-plan tabs; visual discovery-style cards | High | Partly done: tabs are one sticky row (PR #5). Card grid open; **Decided (D10)** **Front page built (Batch A); plan card grid in Batch C.** **Plan card grid built (Batch C).** |
| LP-06 | Redesign "What's in your plan" | High | Open; **Decided (D10)** **Built (Batch A).** |
| LP-07 | Loading screen and animation | Medium | Open; **Decided (D11)** **Built (Batch A).** |
| DB-01 | Three-stage readiness journey | Product direction | Partly started: dashboard home (PR #5). Scope decision needed; **Decided (D1, D2 (Later: Days Ready score, Tasks tab))** |
| DB-02 | Inventory and shopping status tied to the plan | Medium | Partly done: "I have this" ticks remove Buy buttons and cut the total (PR #5). Purchased / low / expiry open; **Decided (D2 (Batch D inventory))** **Built behind ACCOUNTS_ENABLED (Batch D).** |
| AI-01 | Admin-managed readiness assistant | Later phase | Explore; **Decided (D13: not now; count Copy-for-AI clicks. Stays Later)** |
| HOU-01 | Attic option? | Open question | Open; **Decided (D5: no attic now (Later, heat/cold-tolerant gear only))** **No attic (D5).** |
| HOU-02 | Home features vs storage question overlap | Medium | Open; **Decided (D5)** **Built (Batch B).** |
| EV-01 | Shelter-at-home preference vs backup destination | Medium | Open; **Decided (D4)** **Built (Batch B: approach + destination questions).** |
| EV-02 | Printable map to saved destinations | Medium | Open; **Decided (D4)** **Questions built (Batch B); print page in Batch C.** **Printable places page built (Batch C).** |
| PL-01 | Supplies tagged to their plan sections | High | **Done**: "What you need" strip in each section (merged with PR #2) |
| PL-02 | Separate guidance, actions and pack items | High | Open (storage tips became actions on `claude/headline-copy`); **Decided (D8)** **Built (Batch C: content kinds).** |
| PL-03 | Smaller Sources & disclaimers card | Medium | Partly done: moved to the bottom earlier. Menu placement open (DB-03); **Decided (D9)** **Built (Batch A: /sources).** |
| PL-04 | Share / Download / Print menu | Medium | Open (PR #5 groups them under the dashboard; a menu is still open); **Decided (D9)** **Built (Batch A: Share menu).** |
| GEAR-01 | Full catalog regardless of starting budget | Medium | Partly done: every slot can switch Essential / Standard / Premium. "See all options" and "Revisit budget" open; **Decided (D3)** **Built (Batch C: Compare options).** |
| MT-01 | Exportable maintenance calendar and reminders | Medium | Open; **Decided (D12)** **Calendar + printable list built (Batch C); email reminders in Batch D.** |
| FD-01 | Food review and ration-kit choices | High | Open; **Decided (D7)** **Built (Batch C).** |
| FD-02 | Containers and storage when a food approach needs them | High | Open; **Decided (D7)** **Built (Batch C: buckets sized to bulk staples).** |
| FD-03 | Food constraints that change recommendations | Medium | Open; **Decided (D7 (diet/allergy question Later))** **Allergy line added (Batch C); question Later.** |
| WT-01 | More water-treatment choices | High | Open; **Decided (D6)** **Filter-type question built (Batch B); treatment layers in Batch C.** **Treatment layers built (Batch C).** |
| WT-02 | Complete water-readiness kit | Medium | Open; **Decided (D6)** **Built (Batch C: water kit).** |
| WT-03 | What counts as an existing emergency filter (LifeStraw?) | Open question | Open; **Decided (D6 (personal filter counts for the go-bag only))** **Built (Batch B: filter type).** |
| WIZ-01 | Every question and answer traces to a product or resource | High | **Done** (branch `claude/headline-copy`); follow-ups below |
| FG-01 | Front-page focus group (20 simulated participants) | Medium | **Done**; findings below |
| GRID-01 | Say plainly that the plan assumes no grid power for the whole period | Medium | Open (proposed November 18, not yet approved) |
| BUY-01 | Buy links without an Associates tag; no links for "use what you own" items | High | **Done** (PR #4, PR #5) |
| UX-1 | Places page promises saving that doesn't exist while accounts are off | P1 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-2 | Front page says "exact" amounts; the plan calls them estimates | P1 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-3 | Fuel advice contradicts itself (half a tank vs a gallon minimum that can exceed the tank) | P1 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-4 | Required consent boxes below the fold, under the sticky button | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-5 | Evacuation screen asks nearly the same question twice, with different labels | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) · **Accepted (owner, Nov 25 2026)** |
| UX-6 | Three different step counts on the first plan screen | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-7 | Every plan is very long (51–84 steps, 17–22 page PDF), whatever the household | P2 → P3 | **Suggested** (UX pass 2026-11-24) · **Changed per UX pass 2026-11-24-2**: opens on This week (owner decision); full text still long · **Deferred (owner)**: the plan now opens on This week; shortening the full text and PDF waits until real users show what they read. |
| UX-8 | Family wording ("helmets for the kids", "come get us") in one-person plans | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-9 | Plan controls below 44 px (chips, tabs, Buy, Compare, Expand all, source links) | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-10 | Same thing, different names (Confirm email / Email me my plan; go-bag / Bug-out kit; basic / Essential) | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-11 | Compare options "new total" matches no total shown elsewhere | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-12 | Mobility household told to buy 7-gallon (≈58 lb) jugs | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) · **Accepted (owner, Nov 25 2026)** |
| UX-13 | High wildfire-risk household's first 3 steps don't mention fire or evacuation | P2 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-14 | Long or hard sentences (terms, sources, safety lines over 40 words) | P3 | **Suggested** (UX pass 2026-11-24) · **Still open per UX pass 2026-11-24-2**: safety sentences split; Terms/Sources unchanged · **Deferred (owner)**: Terms and Sources are legal and source wording; a plain-language pass needs legal review first. |
| UX-15 | Choices without enough help (floors in an apartment, "Solar / battery", "FEMA recommended") | P3 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-16 | Visible focus box around every questionnaire heading | P3 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-17 | "Your area: Ohio, OH" | P3 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-18 | "TOP PRIORITY:" in capitals | P3 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-19 | Device names pasted into a sentence ("Your Oxygen concentrator, CPAP/BiPAP needs…") | P3 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-20 | Question count differs between front page, start page and questionnaire | P3 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-21 | Footer links 20 px tall | P3 | **Suggested** (UX pass 2026-11-24) · **Fixed per UX pass 2026-11-24-2** (PR #16, merged) |
| UX-22 | "Almost done" summary now sits below the Build button | P3 | **Suggested** (UX pass 2026-11-24-2) · **Fixed per UX pass 2026-11-25** (PR #16, merged) |
| UX-23 | Footer "Privacy" and "Terms" narrower than 44 px | P3 | **Suggested** (UX pass 2026-11-24-2) · **Still open per UX pass 2026-11-25** |
| UX-24 | Short plans show a "Later" heading holding only Skills to practice | P3 | **Suggested** (UX pass 2026-11-24-2) · **Fixed per UX pass 2026-11-25** (PR #16, merged) |
| UX-25 | Short plans (72 h–14 days) list gear with no step for it (window protection, sanitation kit, generator test-run) | P2 | **Suggested** (UX pass 2026-11-24-2) · **Fixed per UX pass 2026-11-25** (PR #16, merged) |
| UX-26 | "Later" names both a shopping phase and a Priority-list stage | P3 | **Suggested** (UX pass 2026-11-24-2) · **Fixed per UX pass 2026-11-25** (PR #16, merged) |
| UX-27 | Taller sticky bar (with the "Almost done" line) starts with the Terms box under it at 375×812 | P3 | **Suggested** (UX pass 2026-11-25) |
| UX-28 | Opt-in 55-gallon drum choice in Compare for households with mobility needs (non-default, with the heavy warning) | P3 | **Suggested** (owner: later, Nov 25 2026) |
| UX-29 | Q2 wording: "Is anyone elderly or has limited mobility?" isn't grammatical (design audit DA-14) | P3 | **Fixed** (branch `claude/launch-fixes`, 2026-11-30) |
| UX-30 | Inventory page: 31 rows of status, quantity and date at once; show only what you mark (design audit DA-17) | P3 | **Suggested** (design audit 2026-11-25) |

### PR merge queue (each needs the owner's OK)
#3 Windows test fixes → #4 Buy links without a tag → #5 dashboard redesign → `claude/headline-copy` (no PR yet).
Each is stacked on the one before it.

---

## 1. New items

### DB-03 Dashboard with tabs, an account / settings menu, and an inventory page to come back to
**Type:** Owner request (November 22). **Priority:** High. **Status:** Open.

**Requested:** A real dashboard with appropriate tabs, a settings / account menu, and an inventory page people
come back to.

**Suggested (assistant):**
- **Tabs** (one sticky row on phones, the same pattern as the plan's chapter tabs):
  1. **Overview**: today's dashboard (this week's progress, Next up, key numbers, Day 0 link).
  2. **Plan**: the four chapters (Do now, Supplies, Power & heat, People & plans).
  3. **Inventory**: everything the plan recommends, one row per item, with status *Have / Need / Bought / Low or
     due*, quantity on hand vs recommended, and an expiry or service date where it matters (water rotation,
     batteries, fuel stabilizer, food, filters, first-aid kit). Shows what's left to buy and its cost. "Have"
     feeds back into the plan so it never sells what someone owns (today's "I have this" ticks are the start).
  4. **Tasks**: priority steps, maintenance calendar and reminders (links to MT-01).
  5. **Report**: share, email, PDF, fridge checklist, print (links to PL-04).
- **Top-right account menu (LP-01):** signed out: "Save my plan" (email magic link), Sources & safety, Help, Terms,
  Privacy. Signed in: My plans, Household profile (change an answer), Inventory, Reminders, Privacy & data
  (export / delete), Sign out. Only show what works in the current release.
- **Coming back:** plans already persist on the server per browser session, and to the account once an email is
  confirmed (magic link at /account). Inventory status should save the same way, so a returning visitor lands
  on Overview or Inventory.

**Done when:** a person can return to their plan on any device after confirming their email, open Inventory, and
see and update what they have; the dashboard tabs and the account menu work on phone and desktop with the keyboard.

**Decisions needed:** Should inventory work without an account (this browser only) or require a saved plan /
magic-link account? Which tabs ship first? Does the signed-out menu appear for visitors who haven't built a plan?

**Depends on:** DB-01 scope, DB-02, PL-04, MT-01. Probably a database change (inventory status per item) and a
new migration, which is the owner's to apply.

### WIZ-01 Every question and answer traces to a product or resource
**Type:** Owner request (November 21). **Status:** Done on `claude/headline-copy`.

Measured all 58 answer changes against a base household: each one now changes a product or quantity, or adds a
step that carries a Buy option or an official link. `tests/pathways.test.ts` now enforces it.

- **Fixed (8 answers only changed wording):**
  - **Storage (garage, basement, shed, closets, very limited):** each is now a step with containers to buy and a
    how-to link.
  - **Heat (oil, propane, electric):** each is now a step with the Ready.gov winter link; electric heat also
    points to cold-rated sleeping bags.
  - **Townhouse:** a new step on HOA rules and agreeing generator placement with neighbors, with CDC CO safety and
    CO alarms.
- **Same resources as the base answer (3, exempt in the test):** diesel and hybrid vehicles, and a fallback 500
  miles away. They use the same vehicle kit, fuel and evacuation guidance; distance changes the fuel amounts.

**Follow-ups (open):**
- **Diesel:** add a winter anti-gel additive to the catalog for cold areas.
- **Mobility:** "Mobility & access kit" has no store link because its examples are "match current equipment".
  Consider real products (whistle, hearing-aid batteries, transfer aid).
- **Related questions:** HOU-02 (storage overlap), EV-01 (shelter preference) and WT-03 (what counts as a filter)
  are wording problems in the same questions.

### FG-01 Front-page focus group: 20 simulated participants
**Type:** Assistant research (November 21). **Status:** Done. Simulated personas, not real customers: use it to
catch confusing wording, then confirm with real people.

Participants spanned a Long Island parent, a retiree couple, an NYC renter, a serious prepper, a skeptic, a new
homeowner, a caregiver for a parent on oxygen, a rural well owner, a Florida hurricane veteran, a budget-tight
20-something, a gear enthusiast, a plain-English reader, a nurse, an email-capture marketer, an SEO / affiliate
specialist, a parents' Facebook-group member, a small landlord, a Californian (wildfire / quake), a Texas 2021
winter-storm survivor and an accessibility advocate.

- **Headline:** "Know exactly what to do when the power goes out" led (13 of 20). Power outages are the
  experience nearly everyone shares. **Superseded by owner decision LP-03** ("Get what you need. Know what to
  do."), which keeps both halves: supplies and actions.
- **"Emergency plan" / "supply list":** read as homework or a store to several people; the owner's headline
  avoids both.
- **"5 minutes":** was repeated in the eyebrow and the headline. Removed with LP-02.
- **"Every number shows its math":** unclear to non-technical readers ("what math?"). Changed to "Every amount is
  worked out for your household, with the math shown."
- **How it works, step 3:** "Buy in the right order" sounded like a store to the skeptic. "Buy only what you're
  missing" names the real difference: the plan skips what you own.
- **Trust:** the skeptic and the accessibility advocate wanted to know how a free tool makes money. The footer now
  says plainly that we may earn a commission, and that recommendations follow the specs, not commissions.
- **Coverage people looked for:** medical-device backup power and plans for kids and pets. Added to "What's in
  your plan".
- **Name feedback (for the owner's naming decision):** "ReadyReport" read to some as a document or a credit
  report, and to others as reassuringly concrete.
- **Eyebrow reassurance:** "No sign-up" did build trust for several people. If testing shows hesitation, bring it
  back somewhere other than above the headline (LP-02 note).

### GRID-01 Say plainly that the plan assumes no grid power
**Type:** Assistant recommendation (November 18). **Status:** Open; awaiting the owner's OK.
The numbers already assume no grid power for the whole period (fuel, food without a fridge, no electric stove),
but the question says "outage or disruption". Proposed wording: "Plan for the power being out (and stores closed
or empty) for…", plus one line in Your household: "This plan assumes no grid power for the whole period."

---

## 2. Product direction (owner's log, section 1)

The reference image suggests moving from a one-time plan generator to a continuing readiness dashboard in three stages:

1. **Personalize:** your plan and dashboard. Understand the household, tailor the plan, make the dashboard
   reflect what matters to them.
2. **Build readiness:** interact with your dashboard / inventory and stock up. Track what's owned, missing,
   purchased and due for replacement.
3. **Stay ready:** set up alerts, tasks and triggers; print your report.

Design cue: three numbered cards, each with an icon and a short outcome-led description. Approachable and
action-oriented, not a dense feature list.

**Scope flag:** current MVP is questionnaire → immediate plan → optional email, with sign-up optional.
Persistent inventory, personalized dashboards and automated reminders need saved-plan / account capabilities.
Treat the three stages as future direction; don't expand the MVP or require accounts without explicit approval.

---

## 3. Landing page and first impression (owner's log, section 2)

### LP-01 Top-right profile / product menu
**High · Open · Owner request.** Add a standard profile menu top right with relevant product information and
settings. Candidate menu: Profile / Sign in, Plan settings, Household & inventory, Notifications / reminders,
Privacy & data, Help, About, Sources & safety, Terms and Privacy. Show only what the current release supports;
a clear signed-out state.
**Done when:** visible and usable on desktop and mobile, keyboard accessible, doesn't compete with "build plan".
**Note:** a signed-out visitor must not be led to believe their plan is saved unless it is. Now part of **DB-03**.

### LP-02 Remove the eyebrow line above the headline
**Medium · Done (`claude/headline-copy`) · Owner request.** Removed "Free · No sign-up · About 5 minutes".
Bring the reassurance back elsewhere only if testing shows it's needed.

### LP-03 Replace the main headline
**High · Done as working copy · Owner request.** Direction: "Get what you need, know what you have to do."
Working copy now live on the branch: **"Get what you need. Know what to do."** Plain language, confidence-building,
not prepper-oriented.

### LP-04 Simplify the hero supporting copy
**High · Done as working copy · Owner request.** Now: "Take the guesswork out of getting prepared. Know what to
keep on hand, what to do first and how to stay ready." Draft, not final approved wording.

### LP-05 Stationary sample-plan navigation, more visual
**High · Partly done · Owner request.** Keep sample-plan tabs stationary at the top; replace the list-heavy look
with boxed, discovery-style cards (layout cue from Spotify Discover; no copying its branding or UI).
**Done so far:** the plan's four chapter tabs are a single sticky row (PR #5).
**Open:** the card grid. Decide whether tabs stick to the viewport or only within the sample-plan area.
**Done when:** tabs stay available while browsing; cards are scannable, responsive and distinct, with no
hidden detail or horizontal-scroll traps.

### LP-06 Revamp "What's in your plan"
**High · Open · Owner request.** Needs a complete overview and redesign. Suggested: four outcome-led cards
matching the chapters (Do now, Supplies, Power & heat, People & plans), each saying what you get, showing a few
representative contents and linking to the sample. One strong overview statement plus "see an example" rather
than a list of section names.
**Done when:** a first-time visitor understands the breadth and value in seconds; it feels like a curated
dashboard, not a table of contents.

### LP-07 Loading screen and animation
**Medium · Open · Owner request.** Change both the look and the motion. Calm and polished, consistent with the
visual language. Status messages only for real work; no fake percentage. Accessible status announcement;
respects reduced motion.
**Done when:** intentional design, restrained animation, accurate text, works on mobile and desktop, doesn't make
the app feel slower. Confirm which loading states are in scope (questionnaire submit, plan generation, or both).

---

## 4. Dashboard and ongoing readiness (owner's log, section 3)

### DB-01 Organize around the three-stage readiness journey
**High · Product direction · Partly started.** Potential areas: readiness overview, household profile, owned
inventory, shopping / replenishment, tasks and maintenance, alerts / triggers, downloadable report. Make the
next best action obvious at each stage.
**Done so far (PR #5):** the dashboard is the plan's home: current-stage progress, Next up (tick, undo, advances),
key numbers, shopping list with "I have this", Day 0 shortcut.
**Done when:** the user can see where they are in the journey and what moves them forward.
**Note:** likely a later-phase experience; define MVP vs later release before building more (see DB-03).

### DB-02 Connect inventory and shopping status to the plan
**Medium · Partly done · Assistant recommendation.** Mark each item owned, needed, purchased or low / due;
feed owned items back into generation so the app doesn't recommend buying them; quantity on hand and expiry /
service dates where relevant.
**Done so far:** "I have this" ticks on the shopping list cut the total and hide that item's Buy buttons
everywhere, and they're saved with the plan.
**Open:** purchased / low / due states, quantities, expiry dates, and feeding owned items into generation
(today it hides Buy buttons; it doesn't change the computed quantities).

### AI-01 Admin-managed readiness assistant
**Later phase · Explore · Product concept.** The full concept is in the owner's log (November 21). Key points to
preserve:
- **What it is:** a plan-aware "Ask about my plan" helper in the dashboard, optional and unobtrusive, never
  blocking ordinary controls. Starter prompts: finish my inventory, I already own these, what first, explain my
  water, prepare for winter, turn maintenance into reminders.
- **Numbers:** it explains the plan's calculated numbers; it never recalculates or invents them.
- **Knowledge:** admin-maintained, not model training. A curated, versioned knowledge library with source,
  reviewer, review dates and publication status; draft → preview → approve → publish; rollback and audit trail.
- **Changes:** it proposes a structured change, shows before / after, and the user approves. The server then
  validates, saves and recalculates. No direct database writes, no arbitrary SQL, permissions checked on every
  call, row-level security, an allowlist of fields. It never deletes accounts, changes consent or edits
  medical / safety answers.
- **Safety and privacy:** no diagnosis or dosing, never contradicts official evacuation orders, guards against
  prompt injection, health data not sent by default, clear AI disclosure, deletable history, no marketing use,
  the app fully usable without AI.
- **Rollout:** Phase 1 read-only companion → Phase 2 user-approved organizer (needs accounts) → Phase 3 opt-in
  check-ins and reminders.
- **Open decisions:** minimum read-only scope; which actions in Phase 2; chat history default; consent wording
  for health data; who approves safety knowledge.

---

## 5. Questionnaire / home profile (owner's log)

### HOU-01 Attic option?
**Open question (owner).** If added, decide what it captures: whether an attic exists, has usable storage, or is
safely accessible. Add it only if the answer changes a recommendation, storage plan or safety instruction; don't
assume an attic suits emergency storage.

### HOU-02 Home features vs supply-storage overlap
**Medium · Open · Owner request.** "Your home has…" and "Where can you store supplies?" overlap (basement,
garage). Give them distinct jobs: property features once (has basement / garage / yard); then "Which spaces can
you realistically use to store emergency supplies?", showing spaces from the earlier answers plus Closets and
"Other indoor space". Treat "Very limited space" as a capacity constraint, not a place; consider "No suitable
storage". Store feature and usability separately so they can't contradict each other. Coordinate with HOU-01.
**Open decisions:** show only spaces from the home profile, or all with unavailable ones marked? Separate
"Very limited" from "No suitable storage"?

### EV-01 Rework "If you had to leave home, where would you go?"
**Medium · Open · Owner request.** The question assumes leaving. First ask the preferred approach: shelter at home
when safe (with a backup plan) / family or friends / another property / hotel or public shelter / not sure. If
they prefer staying home, keep shelter-in-place prominent but ask: "If your home becomes unsafe or officials order
an evacuation, where could your household go?" Make clear a preference never overrides an official order.
**Done when:** a shelter-at-home preference feels like a valid answer, and every plan still has a realistic
fallback; the plan separates shelter-in-place from evacuation actions.

### EV-02 Printable destination map
**Medium · Open · Owner request.** In the dashboard / report to-do list, print a map and route to each specific
saved destination (support several). If the user chose shelter-only, a category without a place, or is unsure:
don't invent a destination; prompt to add one or say no map is ready. Official instructions and closures take
precedence over a printed route.

---

## 6. Plan content, supplies and presentation (owner's log, section 4)

### PL-01 Attach supplies and resources to their sections
**High · Done · Owner request.** Each section ends with a "What you need" strip (that section's gear with Buy
buttons, official links, and a note for grocery staples). One item record shared across the plan.

### PL-02 Separate guidance from actionable tasks
**High · Open · Owner request.** Some content (e.g. Kids & morale: keep routines, give each child a job) is
guidance, not a to-do; other items are actions (baby gates, extra outfits and sleep sacks, ID card in each go-bag).
Introduce types *Guidance*, *Action* and *Pack / supply*: guidance reads as advice, actions can be ticked or
scheduled, pack items link to inventory and shopping. Apply across chapters. Only true actions count toward
progress. (This also fixes progress counts like "82 steps", which today include pack lists.)

### PL-03 Smaller Sources & disclaimers card
**Medium · Partly done · Owner request.** Move the fuller sources and legal text into the menu (About / Sources &
safety); keep concise safety notes inline where decisions happen (generators, CO, fuel, water treatment, medical).
Never hide urgent safety warnings or required disclosures to save space.

### PL-04 Share / Download / Print menu
**Medium · Open · Owner request.** Put Email me my plan, Download plan PDF, Print and Fridge checklist in one
clearly labeled menu in the plan header, separate from the account menu. Keep email optional; downloads never
require an email; don't imply a plan is emailed or saved until it is.

### GEAR-01 Full suitable catalog regardless of starting budget
**Medium · Partly done · Owner request.** The budget sets the default level and purchase order, not a permanent
filter. Show the best fit for the budget plus "See all options", "Compare levels" and "Revisit my budget"; label
options "Recommended for your budget", "Lower-cost alternative", "Upgrade option", "Other compatible choices",
with the price difference, the trade-off and the effect on the total; save upgrades as future purchases without
changing the stated budget. Budget never hides a suitable item; fit and safety rules still apply.
**Done so far:** every slot can be switched between Essential, Standard and Premium in place.
**Open decision:** flexible target by default, with an optional hard cap?

---

## 7. Maintenance, reminders and exports (owner's log, section 5)

### MT-01 Exportable maintenance calendar with reminders
**Medium · Open · Owner request.** Calendar export (.ics), printable calendar, opt-in email reminders. Each entry
has item, interval, last done, next due and a "done" action. Reminder preferences stay separate from marketing
consent. Automatic alerts need saved plans / accounts and a delivery mechanism.

---

## 8. Food (owner's log, section 6)

### FD-01 Revisit food planning; add ration-kit choices
**High · Open · Owner request.** Compare ready-to-eat shelf-stable meals, ration / emergency meal kits and bulk
staples on cost, preparation, water and fuel needs, storage footprint, variety and shelf life. Keep the calorie
math transparent and the age-based quantities.

### FD-02 Containers and storage with a food approach
**High · Open · Owner request.** Bulk food brings an appropriately sized storage plan (food-safe containers,
sealed storage, labels, rotation, pest and moisture protection); ready-packed kits don't get bulk-storage upsells.

### FD-03 Food constraints that change recommendations
**Medium · Open · Assistant recommendation.** Optional dietary pattern or restrictions, allergies, infant and
toddler food, no-cook capability. Ask only what changes the plan; no unnecessary health details.

---

## 9. Water (owner's log, section 7)

### WT-01 More water-treatment choices
**High · Open · Owner request.** Use-case comparison: gravity / pump / squeeze filters, personal straw filters
(LifeStraw-style), chemical treatment (chlorine dioxide, iodine where appropriate), boiling as a fallback, safe
storage, pre-treating cloudy water. State each method's limits.
**Note:** don't imply every filter removes viruses or chemicals; never generate dosages from memory; iodine has
health restrictions; follow current public-health guidance and labels.

### WT-02 Complete water-readiness kit
**Medium · Open · Assistant recommendation.** Storage containers, safe dispensing, rotation labels, measuring and
transfer, spare filter elements, treatment expiry tracking, a backup method. Distinguish stored water from water
that still needs treatment: collect → pre-treat → treat → store → dispense → rotate.

### WT-03 What counts as an existing emergency filter?
**Open question (owner).** Does a LifeStraw personal filter count as "Yes" for "Do you already have a water filter
for emergencies?" The hint ("gravity or hollow-fiber, not a fridge or pitcher filter") is unclear to a novice.
Explain in plain language with recognizable examples; consider asking which type they own (personal straw vs
household gravity), since a personal filter doesn't supply a household.

---

## 10. Scope notes to preserve (owner's log, section 9)

- Baseline: questionnaire → immediate plan → optional email. Sign-up stays optional.
- Profile / inventory / alerts may need accounts, data structures, notification preferences, scheduled jobs and
  new privacy / consent treatment.
- All household calculations stay deterministic and transparent; AI wording never invents amounts or changes
  safety instructions.
- Water, food, children, power and fuel content needs a dedicated factual review before launch.
- The final name stays a setting (`NEXT_PUBLIC_BRAND_NAME`); never hard-code a name. "ReadyReport" is the current
  working choice (November 18) and can change.
- AI-01 is later phase and separate from the constrained summary-rewriting feature.
- GEAR-01: the starting budget sets defaults and order; it never locks people out of the suitable catalog.

## 11. Open decisions (owner's log, section 10, plus new)

1. ~~Budget: flexible target by default, with an optional hard cap? How to browse / save above-budget gear?~~ **Closed: D3: flexible target, no hard cap; Compare options.**
2. ~~Profile menu for signed-out visitors: shown? What does it contain?~~ **Closed: D9.**
3. ~~Are the three dashboard stages the long-term structure, or introduced gradually after the no-sign-up flow?~~ **Closed: D1/D2: launch lean; dashboard tabs in the accounts track.**
4. ~~Inventory without an account (this browser only), or only with a saved plan / magic-link account? (DB-03)~~ **Closed: D2: saved on this device for 30 days without an account; account = any device.**
5. ~~Sample-plan tabs: stick to the viewport, or only within the sample area?~~ **Closed: D10: pinned while in the plan.**
6. ~~Maintenance reminder channels first: calendar file, email, push, or a mix?~~ **Closed: D12: calendar file + printable list at launch; opt-in email with accounts.**
7. ~~Which food approaches and water-treatment methods are supported in the first release?~~ **Closed: D6, D7.**
8. ~~Does the existing-filter question include personal straw filters?~~ **Closed: D6: yes, counts for the go-bag only.**
9. ~~How should the questionnaire separate a shelter-at-home preference from a required evacuation?~~ **Closed: D4.**
10. ~~Map for every saved destination? What detail is needed before a map can be made?~~ **Closed: D4: printable page with a directions link, no embedded map.**
11. ~~Which loading states get the redesigned loading screen, and which real milestones can be shown?~~ **Closed: D11.**
12. ~~Share / Download / Print menu contents: email, PDF and print only, or the fridge checklist and more?~~ **Closed: D9.**
13. ~~Attic option: what should it capture?~~ **Closed: D5: no attic now.**
14. ~~First AI assistant release: read-only? From which sections and sources?~~ **Closed: D13: not now.**
15. ~~Which profile, inventory, task, maintenance and destination changes may the assistant propose later?~~ **Closed: D13: not now.**
16. ~~Chat history storage and consent / retention before any household or health data reaches the AI provider?~~ **Closed: D13: not now.**
17. ~~Which admin roles edit, review, publish and roll back AI knowledge?~~ **Closed: D13: not now.**
18. ~~How do "Your home has…" answers feed "Where can you store supplies?" without repeating questions?~~ **Closed: D5.**
19. ~~**New:** Which dashboard tabs ship first (DB-03)?~~ **Closed: D9/D10 + Batch D: Overview / Inventory / Report.**
20. **New:** Say "no grid power for the whole period" in the question and plan (GRID-01)?

## 12. Owner decisions, November 22, 2026 (docs/BUILD_BRIEF.md)

D1–D13 are recorded in docs/BUILD_BRIEF.md. The build log is docs/BUILD_LOG.md, and the fact-check list is docs/FACTCHECK.md.
- **Launch track** (Batches A, B, C): menus and save bar, front page, loading screen, Copy for AI, evacuation / storage / filter questions, content kinds, card-grid plan view, Compare options, food approaches, water treatment, DIY tips (flag off), When you must leave, calendar.
- **Accounts track** (Batch D, `ACCOUNTS_ENABLED` off): account tiers, inventory, My places, dashboard tabs, food mixing, tip matching, email reminders, full export and delete.

### Later (decided to wait)
AI-01 in-app assistant · diet/allergy question · attic for gear · phone notifications · inventory expiry reminders · shared household editing · hard budget cap · Tasks tab · Days Ready score.

## 13. New notes

Append new observations under the right area with a new ID: the screen or page, what happens, the desired result,
and any screenshot reference. Mark entries Updated or Superseded when direction changes; don't overwrite.

## 14. UX pass findings (Suggested)

Found by `/ux-pass` (`.claude/skills/ux-pass/`). Each report is in `docs/ux/`. These are **Suggested** only: none is
decided or approved until the owner says so. Priorities: P1 blocks or misleads, P2 friction, P3 polish. A later
pass marks an item "Fixed per UX pass <date>"; items are never deleted.

### UX pass 2026-11-24

Report: `docs/ux/UX_PASS_2026-11-24.md` (screens, evidence and suggested fixes for each item).

- **UX-1** (P1, Suggested): Places page promises saving that doesn't exist while accounts are off.
- **UX-2** (P1, Suggested): Front page says "exact" amounts; the plan calls them estimates.
- **UX-3** (P1, Suggested): Fuel advice contradicts itself (half a tank vs a gallon minimum that can exceed the tank).
- **UX-4** (P2, Suggested): Required consent boxes below the fold, under the sticky button.
- **UX-5** (P2, Suggested): Evacuation screen asks nearly the same question twice, with different labels.
- **UX-6** (P2, Suggested): Three different step counts on the first plan screen.
- **UX-7** (P2, Suggested): Every plan is very long (51–84 steps, 17–22 page PDF), whatever the household.
- **UX-8** (P2, Suggested): Family wording ("helmets for the kids", "come get us") in one-person plans.
- **UX-9** (P2, Suggested): Plan controls below 44 px (chips, tabs, Buy, Compare, Expand all, source links).
- **UX-10** (P2, Suggested): Same thing, different names (Confirm email / Email me my plan; go-bag / Bug-out kit; basic / Essential).
- **UX-11** (P2, Suggested): Compare options "new total" matches no total shown elsewhere.
- **UX-12** (P2, Suggested): Mobility household told to buy 7-gallon (≈58 lb) jugs.
- **UX-13** (P2, Suggested): High wildfire-risk household's first 3 steps don't mention fire or evacuation.
- **UX-14** (P3, Suggested): Long or hard sentences (terms, sources, safety lines over 40 words).
- **UX-15** (P3, Suggested): Choices without enough help (floors in an apartment, "Solar / battery", "FEMA recommended").
- **UX-16** (P3, Suggested): Visible focus box around every questionnaire heading.
- **UX-17** (P3, Suggested): "Your area: Ohio, OH".
- **UX-18** (P3, Suggested): "TOP PRIORITY:" in capitals.
- **UX-19** (P3, Suggested): Device names pasted into a sentence ("Your Oxygen concentrator, CPAP/BiPAP needs…").
- **UX-20** (P3, Suggested): Question count differs between front page, start page and questionnaire.
- **UX-21** (P3, Suggested): Footer links 20 px tall.

### UX pass 2026-11-24 (second pass)

Report: `docs/ux/UX_PASS_2026-11-24-2.md`. After the fixes on `claude/ux-fixes-2026-11-24` (merged in PR #16): UX-1 to UX-6,
UX-8 to UX-13 and UX-15 to UX-21 are fixed; UX-7 changed (now P3) and UX-14 is still open. New items, all **Suggested**:

- **UX-22** (P3, Suggested): "Almost done" summary now sits below the Build button.
- **UX-23** (P3, Suggested): Footer "Privacy" and "Terms" narrower than 44 px.
- **UX-24** (P3, Suggested): Short plans show a "Later" heading holding only Skills to practice.
- **UX-25** (P2, Suggested): Short plans (72 h–14 days) list gear with no step for it (window protection, sanitation kit, generator test-run).
- **UX-26** (P3, Suggested): "Later" names both a shopping phase and a Priority-list stage.

### Owner decisions, November 25, 2026 (PR #16)

- **Accepted as is:** the mobility answer switches the household to lighter water containers (UX-12); the
  14-gallon tank assumption (stays in docs/FACTCHECK.md as FU-3); the "Which one?" choice on the evacuation screen
  (UX-5).
  - Note for the owner: the decision says Compare options still offers the bigger containers. It doesn't. For
    households with mobility needs, 7-gallon jugs, bricks and drums are tagged `!mobility`, so Compare doesn't
    list them. Nothing was changed; say if they should come back as non-default Compare options.
- **Deferred (owner):** UX-7 (full plan length: the first screen is fixed; the rest waits for real-user evidence)
  and UX-14 (Terms and Sources reading level: legal wording, needs legal review).

### UX pass 2026-11-25

Report: `docs/ux/UX_PASS_2026-11-25.md` (PR #16). UX-22, UX-24, UX-25 and UX-26 are fixed; UX-23 is still open;
UX-7 and UX-14 are deferred (owner). New, **Suggested**:

- **UX-27** (P3, Suggested): with the summary in the sticky bar, the Terms box starts under the bar at 375×812.
  Tapping Build still scrolls to it and focuses it.

### Owner decision, November 25, 2026 (PR #16, final items)

- **UX-12 follow-up:** for households with mobility needs, 7-gallon jugs and 3.5-gallon bricks are back as
  non-default choices in Compare options, each with "Heavy when full (about N lb). Choose only if someone can lift
  it, or store it where you'll use it." (N = container size × 8.34 lb from the rules constants, rounded up: 59 and 30.) The default stays 1-gallon jugs; heavy containers are never picked or set
  aside automatically, and a choice is honoured (FACTCHECK WT-11, WT-13).
  - **55-gallon drums: later (owner, Nov 25 2026).** Drums aren't a Compare level for any household (the engine
    adds them for large storage spaces), so offering them needs a new kind of choice. They stay off for mobility
    households for now; see UX-28.


### CAT-01 The Supabase catalog drops gear levels (found Nov 25, 2026; **Fixed** in PR #17, merged: migrations 0009 and 0010, owner applies them)

`lib/catalog/db.ts` (`catOut` / `catIn`) and the `gear_catalog` table have no columns for `level` or `excludes`. In
production (Supabase store) every catalog item therefore loads without its Essential / Standard / Premium level, so
the à la carte gear levels and Compare options don't work as they do in demo mode and tests (file store, seed
catalog). This predates PR #16. Fix: a migration adding `level` and `excludes` columns, the mappings in `db.ts`,
and a round-trip test; the owner applies the migration. (The PR #16 weight rule for households with mobility needs
deliberately uses only fields the table already keeps: the item's qty key and the rules constants.)

### Design audit 2026-11-25 (docs/ux/DESIGN_AUDIT_2026-11-25.md)
Scored against docs/DESIGN.md. DA-1 to DA-13, DA-15 and DA-16 are fixed on branch claude/design-pass. Two are left for the
owner:
- **UX-29** (DA-14, P3, Suggested): Q2 asks "Is anyone elderly or has limited mobility?". Suggested: "Is anyone older or
  less mobile?" The label feeds docs/PATHWAYS.md and the e2e tests by name, so it's the owner's call.
- **UX-30** (DA-17, P3, Suggested): the accounts-track inventory page shows every item with a status, quantity and date.
  Suggested: list items as plain rows and open the details only for the ones marked Have, Bought or Low. A one-line
  intro ("You only need to change what you already have…") was added for now.

### Cookies blocked (found in the phone test, 2026-11-29)
- **CK-1** (P2, **Built** and merged (#34)): the questionnaire page shows "Your browser is blocking cookies, so we can't save your plan here. Allow cookies for this site, or enter your email to keep it." with the sign-in email box when no session cookie came back (e2e/cookies.spec.ts). Original note:  if the session cookie isn't stored (cookies blocked, or a browser that drops it), "Build my plan" ends on
  "We can't find that page". Suggested: before building, check that the cookie was kept (set it on the start call and read it back) and,
  if not, show a clear "Your browser is blocking cookies" message with what to change, instead of a dead end. Not built yet. The Secure
  flag no longer depends on NODE_ENV (it follows APP_URL), which fixes the http-address case but not a browser that blocks cookies.

### UX pass 2026-11-30 (docs/ux/UX_PASS_2026-11-30.md)
On the default branch at 97fa54b, with the fixed ux-pass scripts (PR #38). P1 1 · P2 6 · P3 6, all **Suggested**. UX-29 and UX-30 are still open.
- **UX-31** (P1): the stage caption, "Whole list at this level" and Compare options show $3,926–$8,152; the Shopping list card shows $3,567–$7,793 for the same 2-week list (food and supplies lines are in one and not the other). Suggested: one total, or label the difference.
- **UX-32** (P2): /start says "Your answers are saved in this browser as you go"; they are also saved to our server.
- **UX-33** (P2): the front page's "How it works" lists "budget"; there is no budget question now.
- **UX-34** (P2): Privacy shows "Template — have counsel review before launch."; Terms say "the operator of ReadyReport". Launch blockers.
- **UX-35** (P2): with the accounts track on, the plan has Overview / Inventory / Report at the top and the five-section bar at the bottom.
- **UX-36** (P2): the reminders tick lists day 3, day 30 and seasonal; the follow-ups also include day 1.
- **UX-37** (P2): Lighthouse performance: front 92, about 93 (target 95+); flags-on plan 90 and inventory 85.
- **UX-38** (P3): the disclaimer shows three times on a plan screen (header, end-of-tab card, footer).
- **UX-39** (P3): Expand all / Collapse all is the first control on the Do now first screen and does nothing there.
- **UX-40** (P3): the evacuation callout's title and first sentence are the same.
- **UX-41** (P3): the vehicle counters, the "how would you get there" question and the health consent box need a scroll.
- **UX-42** (P3): the Share menu overlaps the bottom bar, and the Menu's "This plan" group repeats it.
- **UX-43** (P3): a household with a toddler gets no child item in "Start with these 3" (a question for real users).

### Launch fixes (owner, 2026-11-30; branch `claude/launch-fixes`)
- **Fixed:** UX-29 (Q2 now "Does anyone in your household have trouble getting around?", same answer), UX-31 (one total for a list: "gear $X–$Y + food and supplies about $Z", tested for every persona and stage), UX-32, UX-33, UX-36, UX-37 (front page and About score 98 to 99 on Lighthouse mobile when run alone; the 92 and 93 came from a run under load), UX-38, UX-39, UX-40, UX-42. All prices and totals now show rounded (nearest $100, nearest $10 under $100, "under $10" for tiny prices); the engine's values stay exact, and cash on hand stays exact because it is advice, not a price.
- **Deferred (owner):** UX-35 (two tab bars with accounts on), UX-41 (answers below the first screenful), UX-43 (no child item in the first 3 for a toddler household).
- **CK-1b (Deferred, owner):** an email-first start, so a brand-new person with cookies blocked can keep a new plan by email. The CK-1 message and sign-in box are built; this is the missing second half.

### UX pass 2026-12-06 (docs/ux/UX_PASS_2026-12-06.md)
On the default branch at c0a2290 (includes #46 and #50), all 8 households plus an 80-participant scripted focus group (10 variants of width, text size, scheme and reading speed per household). P1 1 · P2 5 · P3 4, all **Suggested**. UX-30, UX-34, UX-35, UX-41 and UX-43 are still open; UX-29, UX-31 to UX-33, UX-36 to UX-40 and UX-42 are confirmed fixed.
- **UX-44** (P1): on "Tell us about your home", the three-column Home type grid overflows when text is 125% or more on a 320 to 360 px phone (150% on 414 px). "Apartment" doesn't fit; the page scrolls sideways (28 of 80 participants; 0 of 32 at normal text).
- **UX-45** (P2): shopping-list rows give the name about 140 px, so names take three lines and prices split ("$60–" / "$100").
- **UX-46** (P2): the tight-budget household sees "gear $800–$1,700 + about $200" for 2 weeks; the 3-day total shows only after switching the stage.
- **UX-47** (P2): the sample page's only start button is a ghost button at the top; the amber one is below the fold.
- **UX-48** (P2): 12 "Details" buttons in cards, Compare, the Shopping list and the tips tab are 36 × 44.
- **UX-49** (P2): Compare options is 16.7 phone screens and 2,213 words.
- **UX-50** (P3): the loading screen has no `<h1>`.
- **UX-51** (P3): at 768 px lines run about 105 characters (V7 says about 65).
- **UX-52** (P3): choice cards in Power and vehicles align text unevenly.
- **UX-53** (P3): the Gulf household's first step is "Get ready for your area's biggest risks"; the sample says "hurricanes and flooding".
- **Script drift (not a UX finding):** `.claude/skills/ux-pass/scripts/personas.ts` looks for a question group "elderly"; the question is now "trouble getting around". Fix on its own branch.
