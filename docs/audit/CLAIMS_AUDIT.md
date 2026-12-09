# Customer-facing claims audit

Date: 2026-12-08. Method: every factual or promise-like sentence in the public pages and metadata, the questionnaire and dashboard, the emails, the PDFs, the samples and the demo was listed and checked against the code and tests. Docs and copy only: no behavior was changed.

**Status key**
- **BACKED**: the code or a test does what the sentence says.
- **OVERSTATED**: the sentence says more than the code does. Customer-facing copy was fixed in this PR (marked *fixed*), or the cause is behavior and is listed for the owner.
- **NEEDS OWNER**: true only if something outside the code is true (a scheduled job, hosting setup, FACTCHECK review) or a legal call is needed.

Legal text (Terms, Privacy) was **not edited**. Issues there are in section E for counsel.

**Counts:** see the end of this file (they are computed from the tables).

---

## A. Front page and metadata (`components/Landing.tsx`, `app/page.tsx`, `app/layout.tsx`, `app/opengraph-image.tsx`; the demo page uses the same Landing)

| # | Claim | Where | Status | What backs it, or what changed |
|---|---|---|---|---|
| A1 | "About 5 minutes of questions" | Landing, Start, not-found | BACKED | 10 to 11 screens; the progress hint uses about 25 seconds a screen (`Questionnaire.tsx`). It is an estimate, not a measured time. |
| A2 | "you leave with 3 things to do first" | Landing | BACKED | Every plan opens on "Start with these 3" (`tests/nextSteps.test.ts`). |
| A3 | "Free" | Landing, metadata, OG image | BACKED | No payment path exists. The affiliate model is disclosed (A17). |
| A4 | "no sign-up" | Landing, Start, metadata | BACKED | An anonymous session builds the plan, PDFs and fridge sheet (the `no sign-up` e2e flow). |
| A5 | "Every amount is worked out for your household." | Landing | OVERSTATED, *fixed* | Water, food and most supplies are. Some lines are fixed text (for example "water (1 L)" in the go-bag). Now: "The amounts of water, food and supplies are worked out for your household." |
| A6 | "Your ZIP, who lives with you, your home, heat and water." | Landing step 1 | BACKED | Those are among the screens. (The questionnaire also asks about vehicles, where you could go and skills; "a few quick questions" is a soft phrase.) |
| A7 | "Amounts worked out for your household, with the math shown" | Landing step 2, metadata, OG | BACKED | The dashboard's key numbers (water, food, cash, generator fuel) each carry their math (`build.ts` `math:`), and the Power & fuel math and food mix tables show the rest. The phrase is pinned by `tests/copy.test.ts`. Not every line of the plan shows math, so About and Sources now say "key numbers" (B3, B8). |
| A8 | "a week-by-week checklist" | Landing step 2, OG description | OVERSTATED, *fixed* | The plan groups steps as This week, This month and Later (Dashboard), not week by week. Now: "a checklist of what to do this week, this month and later". |
| A9 | "steps for your area's hazards" | Landing step 2 | BACKED | Hazard steps come from the ZIP-prefix table. When the prefix is not in the table the plan and the questionnaire say national averages were used (`prof.approximate`, `build.ts` line 424, `Questionnaire.tsx` line 118). |
| A10 | "A shopping list in priority order that skips what you already have at the spending level you choose" | Landing step 3 | OVERSTATED, *fixed* | The list drops an item only after the household marks it as owned ("I have this"). It does not know what they have. Now: "A shopping list in priority order at the spending level you choose, from Essential to Premium. Mark what you already have and it drops off the list." |
| A11 | "Do now: your first steps this week, in order, and a Day 0 checklist" | Chapter card | BACKED | `do-now` chapter, Day 0 section in every plan. |
| A12 | "Supplies: how much water and food to keep, worked out for your household, and what to buy first" | Chapter card | BACKED | Rules engine; safety items rank first (`engine.ts` D3). |
| A13 | "Power & heat: staying warm and powered in an outage, with generator and CO safety" | Chapter card | BACKED | The carbon monoxide and back-feed rules are in every plan; apartments get battery advice and no generator purchase. |
| A14 | "People & plans: kids, pets, medical needs, contacts and when you must leave" | Chapter card | BACKED | Each part appears for the households it applies to; contacts and "When you must leave" are in every plan. |
| A15 | "Examples from a sample household" (the values on the cards) | Landing | BACKED | `sampleSummary()` reads the real engine output for the sample household. |
| A16 | "Based on guidance from Ready.gov, FEMA, the CDC, the American Red Cross and the EPA." | Landing | NEEDS OWNER | The plan's sources list is those plus FoodSafety.gov (not named here). Every FACTCHECK row is still `needs owner` (nothing is approved), so "based on" rests on the owner's review. |
| A17 | "we may earn a small commission if you buy through our links, at no extra cost to you" | Landing, footer, Terms | BACKED | `AFFILIATE_DISCLOSURE`; the disclosure shows only when a Buy link can earn one (`build.ts` line 1500). |
| A18 | "Recommendations come from the specs and your household, not from commissions." | Landing, Sources, plan | BACKED | The engine has no commission or affiliate input; the safety ordering "uses only the item's role, never price or commission" (`engine.ts` line 857). |
| A19 | "Free, no sign-up" in the share preview | OG | BACKED | As A3 and A4. |

## B. Other public pages

| # | Claim | Where | Status | What backs it, or what changed |
|---|---|---|---|---|
| B1 | "Your answers are saved as you go, on this device and on our server." | Start | BACKED | Autosave to local storage and `PUT /api/questionnaire/<id>`. |
| B2 | "If you don't confirm an email, they're deleted after 30 days." | Start, Help, not-found, Communications plan note | NEEDS OWNER | Done by the daily job `/api/cron/emails` (`deleteStaleAnonQuestionnaires`, `deleteUserCascade`); it only runs if production schedules that route with `CRON_SECRET` (`tests/readiness.test.ts` covers the route, not the schedule). See also E5: the 30 days count from the last answer change, not the last visit. |
| B3 | "The amounts come from fixed rules, and the key numbers show their math" | About | OVERSTATED, *fixed* | Was "Every amount comes from fixed rules with the math shown": the key numbers show math, not every line. |
| B4 | "Wording may be smoothed by software, but it never sets or changes a number." | About | BACKED | The writer only sees `{{tokens}}`, and output is rejected if digits or tokens change (`lib/llm/writer.ts`, `tests/aiinput.test.ts`). |
| B5 | "never your street address, and never a diagnosis" | About, Questionnaire | BACKED | The questions have enum or number answers only. Note: the Communications plan and the printable places page take typed text, which could include an address (see item 8 in the NEEDS OWNER list). |
| B6 | "Your answers are encrypted." | About | BACKED | `seal()` AES-256-GCM on answers, plan, consent, inventory and saved places (`lib/server/store/*`). Needs the production encryption key to be set (`secret("encryption")`). Check-offs and email addresses are not encrypted (see E3). |
| B7 | "An email is optional." | About | BACKED | Plan, PDFs and fridge sheet need no email. |
| B8 | "The amounts in your plan are worked out by fixed rules from your answers, and the key numbers show their math" | Sources | OVERSTATED, *fixed* | Same as B3. |
| B9 | "The safety guidance follows these official sources" | Sources | NEEDS OWNER | `docs/FACTCHECK.md` has no `approved` row yet. Until the owner approves or edits them, "follows" is a claim of the owner's review. Suggested alternative if the review is not done by launch: "The safety guidance is based on these official sources." |
| B10 | "Commission never changes which items are recommended or their order. Emails and PDFs never contain Amazon links." | Sources, Compare options | BACKED | A18; `isAmazon` is enforced for email and PDF by `tests/affiliate*.test.ts`. |
| B11 | "The plan never gives medication doses." | Sources | BACKED | Safety linter (`lib/safety/`) and the fuzz test. |
| B12 | "Never run a generator, grill, camp stove or fuel-burning heater indoors…", "Never plug a generator into a wall outlet or dryer outlet." | Sources | BACKED | Required safety text is inserted by code; the fuzz test fails if missing. |
| B13 | "Without an email, your plan and your check-offs are saved on this device for 30 days." | Help | BACKED | Session cookie lasts 30 days; check-offs are in browser storage and on the server. The server copy is purged after 30 days (B2). |
| B14 | "After that, sign in with a one-time link from any device. There are no passwords." | Help, Account | BACKED | Magic-link auth only (`lib/server/auth.ts`). |
| B15 | "Your check-offs carry over" when you change an answer | Help | BACKED | `tests/live.test.ts`, `docs/PATHWAYS.md`. |
| B16 | "check off what you already have, and the plan stops suggesting it. Safety items come first." | Help | BACKED | `ownedItems` drop from the plan (`tests/live.test.ts`, `tests/pathways.test.ts`); safety items rank first (D3). |
| B17 | "The plan, PDF, fridge checklist and print view never need an email." | Help | BACKED | Those routes check the browser session, not an email (`loadPlanFor`). |
| B18 | "Plans without an email are deleted automatically after 30 days." | Help | NEEDS OWNER | As B2. |
| B19 | "A plan opens only in the browser that built it, for 30 days" (without a confirmed email) | not-found | BACKED | `loadPlanFor` matches the session nonce. |
| B20 | "Sample: a Long Island family of four with a dog, 90 days." and "A real plan" | Sample | BACKED | The sample is generated by the same engine; the sample household uses 90 days and the page opens on the Go further list (checked: subtitle "90 days"). |
| B21 | "You won't get reminder or update emails. Sign-in links you request will still arrive." | Unsubscribed | BACKED | The cron skips `unsubscribed_at`; sign-in emails are not marketing. |

## C. Questionnaire, dashboard and inventory UI

| # | Claim | Where | Status | What backs it |
|---|---|---|---|---|
| C1 | "We never ask for your street address." / "Used for your climate and local hazards." | ZIP screen | BACKED | ZIP only (see B5). |
| C2 | "We don't ask about conditions or diagnoses — only what affects supplies and power." | Health screen | BACKED | Three yes/no questions (prescriptions, powered device, mobility). |
| C3 | "They're encrypted, never sold and never used for marketing emails." | Health consent box | BACKED | Sealed answers; follow-up emails are chosen without health answers; `tests/legalcopy.test.ts`. |
| C4 | "A public shelter is always your backup. Your plan shows how to find one that's open." | Leaving screen | BACKED | `leave-shelter` step in every plan (`LEAVE_TEXT.shelter`). |
| C5 | "The plan stops suggesting one you have." | Water filter control | BACKED | `tests/water.test.ts`, `tests/pathways.test.ts`. |
| C6 | "Check off what you already have. It comes off your total and its Buy buttons disappear." | Dashboard | BACKED | `tests/live.test.ts`, e2e. |
| C7 | "Safety items come first, and commissions never change the order." | Compare options | BACKED | A18. |
| C8 | "Saved to your account: open them on any device after signing in." | Account, plans | BACKED | Plans are tied to the user after confirmation. |
| C9 | "Saved to your account and encrypted. We never use these addresses in emails, analytics or AI." | Account, places | BACKED | `places_json` is sealed; places are not in the email, the AI summary or events. |
| C10 | "Saved encrypted with your plan. Deleted after 30 days if you don't confirm an email." | Communications plan | NEEDS OWNER | "Encrypted" is backed (the `inventory` column is sealed, `lib/plan/comms.ts`); the 30-day deletion depends on the daily job (B2) and on what the 30 days counts from (E5). |
| C11 | "Copies a summary of your plan… Health details and addresses aren't included." | Copy for your AI assistant | BACKED | `HEALTH_WORDS` filter and the comms test (typed contacts never reach the summary). |
| C12 | "Go further: plan for 30 days" / "or 90 days" | Dashboard | BACKED | Both settings exist (`scenarioDays` 30 and 90). |
| C13 | "Keep it in your inbox with the PDF and fridge checklist attached, plus a link to come back and update it." | Save my plan form | OVERSTATED, *fixed* | The link in the email only opens the plan in a signed-in session; on another device the person must sign in. Now: "…plus a link back to your plan. On another device, sign in with your email." |
| C14 | "Neighbor contacts (write these in by hand; nothing here is saved)" next to the Communications plan "Saved encrypted with your plan" | Neighbors section vs Communications plan | BACKED | The two labels say opposite things on purpose and are each true: the Neighbors box is a blank table (`blank: true`, no `fill`, nothing stored); the Communications plan fields are saved (sealed) and printed. A reader could still ask why one is saved and the other is not. Suggested follow-up for the owner: add "For contacts you want saved with your plan, use the Communications plan" to the Neighbors box. Not done here because the caption is quoted in FACTCHECK NB-6. |
| C15 | "Email me when maintenance is due. Off unless you turn it on." | Reminders | BACKED | Default off; separate consent. |

## D. Generated plan, emails, PDFs, samples

| # | Claim | Where | Status | What backs it, or what changed |
|---|---|---|---|---|
| D1 | "Quantities are planning estimates." and "General guidance, not professional advice." | Every plan, email, PDF | BACKED | `DISCLAIMER`. |
| D2 | Every number in the plan | Plan | BACKED | `lib/rules/engine.ts` and constants; the writer cannot change numbers (B4); the 300-household fuzz. |
| D3 | The plan's safety and how-to lines (water, heat, power, kids, evacuation, neighbors, skills, small children) | Plan text | NEEDS OWNER | Each has a row in `docs/FACTCHECK.md`; none is approved yet (every row is a variant of `needs owner`). Rows with no official source are marked (GAP-1b, GAP-1c, GAP-2a, GAP-2c, SK-3, others). |
| D4 | "Official evacuation orders override this plan." | Plan, places pages | BACKED | Required callout inserted by code. |
| D5 | "This link works once and expires in 1 hour." | Sign-in email, login page | BACKED | `issueLink` (`auth.ts`): 1 hour for sign-in; tokens are consumed on use. |
| D6 | "the same link lets you come back and update it" | Confirm email | OVERSTATED, *fixed* | The confirm link is single-use (`consumeToken`). Now: "This link works once; after that, you can sign in from any device with a new one-time link." |
| D7 | "…you can ignore this email and you won't hear from us again." | Confirm email | OVERSTATED, *fixed* | A confirm reminder is sent 1 to 6 days later (`cron/emails`). Now: "you can ignore this email. We may send one reminder." |
| D8 | "This link expires in 7 days." | Confirm email | BACKED | 7 days in `issueLink`. |
| D9 | "This is the only reminder we'll send." | Reminder email | BACKED | `hasEmailEvent("sent:confirm_reminder")`. |
| D10 | "Your plan has the food list and fuel math worked out for your household." | Day 30 email | OVERSTATED, *fixed* | Fuel math is built only for households that run a generator or fuel-based heat. Now: "…the food list worked out for your household and, if you plan to run a generator, the fuel math." |
| D11 | "Three days ago you made your plan." | Day 3 email | BACKED | Due from day 3 to day 10 after the plan (`cron/emails`); exact when the job runs daily, a few days late if it does not. |
| D12 | "Never run a generator or grill indoors or in a garage." | Winter email | BACKED | Required safety text. |
| D13 | "You asked for these reminders. Change or turn them off any time." | Maintenance email | BACKED | Opt-in only; settings page. |
| D14 | "Amazon links never go in emails or PDFs" | Email, PDF, Sources | BACKED | `isAmazon` tests. |
| D15 | The communications entries and the neighbor box never go in an email | Email | BACKED | `tests/comms.test.ts`, `tests/neighborsSkills.test.ts`. |
| D16 | "Attached: your short plan as a PDF, plus a two-sided checklist for the fridge." | Plan email | BACKED | Sent only when the attachment is added (`pdfAttached`). |
| D17 | Samples (`samples/`) and the demo page | Samples, demo | BACKED | Regenerated from the same code (`npm run sample`, `npm run demo`). The demo is the static copy of the front page and plan; its saving and email steps are not live (it says "Demo mode" where it matters). |

## E. Legal pages: **not edited**. For counsel

| # | Sentence | Where | Status | Issue |
|---|---|---|---|---|
| E1 | "Template — have counsel review before launch." | Privacy (visible text) | NEEDS OWNER | A customer would see this line. Counsel or the owner should remove it once reviewed. |
| E2 | "Answers and plans are encrypted in our database with AES-256-GCM, on top of our provider's encryption at rest." | Privacy | NEEDS OWNER | True in code. "Provider's encryption at rest" and "Only our servers can read the database" depend on the Supabase setup (RLS on with no policies, service-role key server-side only: README). |
| E3 | "Answers and plans are encrypted" and the list of what is stored | Privacy | NEEDS OWNER | Check-off ticks (`plans.checks`) are stored unencrypted, as are email addresses and click records. The policy does not say so. Counsel may want "answers and plans" to stay as is and a line added for check-offs. |
| E4 | "If you don't confirm an email, we delete your plan 30 days after you last used it." | Privacy, Terms | NEEDS OWNER | See E5, and the daily job must run (B2). |
| E5 | "…30 days after you last used it." | Privacy, Terms | OVERSTATED (behavior, not copy) | The purge measures from the last change to the answers (`questionnaires.updated_at`, which changes on answer saves and dashboard changes through `recompute`). Ticking steps, typing into the Communications plan or editing inventory does not move it. A person who only uses their plan for a month would lose it at day 30. Either the code should count that use, or the copy should say "after your last change". The owner and counsel should choose; no copy was changed. |
| E6 | "Your IP address, used briefly to limit abuse. We don't keep it with your plan." | Privacy | NEEDS OWNER | Rate-limit keys include the address (`ratelimit.ts`); how long they live is a store matter. |
| E7 | "When an AI model helps word your plan, it receives a short description of your home and area, never your email, ZIP code or health answers." | Privacy | BACKED | `tests/aiinput.test.ts` (what the writer is sent). The plan sends an area description, not the ZIP. |
| E8 | "We keep a record of the version you agreed to and when." | Terms | BACKED | `consentRecord`, `TERMS_VERSION`. |
| E9 | "…the plan never suggests public land." | Terms | BACKED | `tests/leaving.test.ts` (no public land). |
| E10 | "Email delivery records are kept 12 months." | Privacy | NEEDS OWNER | Done by the same daily job (`deleteEmailEventsOlderThan`). |
| E11 | "(GDPR/CCPA)" | Privacy | NEEDS OWNER | A legal-compliance claim; counsel's call. |

## F. README, docs and rules files

| # | Claim | Where | Status | Note |
|---|---|---|---|---|
| F1 | "Row-level security is on with no policies" | README | NEEDS OWNER | Depends on the owner applying migrations to the real project. |
| F2 | "no free-text answers" | CLAUDE.md (privacy rule) | OVERSTATED | The Communications plan now stores typed text (names, phone numbers, meeting places, pickup). The questionnaire still has no free-text answers. Suggested CLAUDE.md wording: "no free-text questionnaire answers; the Communications plan stores typed contacts, encrypted, only on the web, PDF and fridge sheet." Not edited here (it is the owner's rules file). |
| F3 | `lib/plan/neighborsSkills.ts` comment "(no free-text answers)" | Code comment | BACKED | True for the Neighbors box (blank, not stored). |

---

## Counts and the NEEDS OWNER list

**86 claims checked.**

| Status | Count | Items |
|---|---|---|
| BACKED | 61 | |
| OVERSTATED, copy fixed in this PR | 9 | A5, A8, A10, B3, B8, C13, D6, D7, D10 |
| OVERSTATED, not a copy fix (behavior or rules file) | 2 | E5, F2 |
| NEEDS OWNER | 14 | A16, B2, B9, B18, C10, D3, E1, E2, E3, E4, E6, E10, E11, F1 |

### NEEDS OWNER (in one list)
1. **The daily job.** Schedule `/api/cron/emails` with `CRON_SECRET` in production. The 30-day deletion (B2, B18, C10), the unconfirmed-email purge and the 12-month email-record purge all depend on it.
2. **What "30 days" counts from** (E5). Either use of the plan should move the clock (a behavior change), or the Privacy, Terms and Help wording should say "after your last change".
3. **FACTCHECK review** (A16, B9, D3). 0 rows are approved. "Based on" and "follows these official sources" rest on this review. Rows with no official source need a keep, reword or drop decision.
4. **Production setup claims.** The encryption key, Supabase row-level security with no policies, service-role key only on the server, and the provider's encryption at rest (B6, E2, F1).
5. **Legal pages, for counsel.** Remove the "Template" line when reviewed (E1); say what is not encrypted, such as check-offs and email addresses (E3); the IP-address line (E6); the GDPR/CCPA claim (E11).
6. **Neighbors box vs Communications plan** (C14). Optional pointer line; both labels are true as written.
7. **CLAUDE.md wording** for "no free-text answers" (F2).
8. **Comms text could contain an address** (B5). The privacy page says meeting places are saved and that the address goes to Google Maps if you tap the link, so the copy is honest; it is noted because About says the questions never ask for a street address.
