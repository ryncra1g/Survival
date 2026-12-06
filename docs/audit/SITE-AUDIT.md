# Site audit and improvement plan (2026-12-06)

Docs only. Built on the default branch after PRs #42 and #44. Roles: **ENG** senior engineer, **UX** designer, **AFF** affiliate marketer, **MER** merchandiser.

**What was and wasn't done.** Read: README, CLAUDE.md, LAUNCH_PLAN, PATHWAYS, FACTCHECK, BACKLOG, the 2026-11-30 UX pass. Ran: `npm run lint` (clean), `npm test` (1076 pass, 1 skipped), 32 official links (0 broken; 2 not confirmable by script), a catalog dump (74 items), `npm run smoke` against a server not started with the smoke environment (see E7). **Not done:** a fresh hand walk of every screen, Lighthouse, and axe. For UX I rely on the 2026-11-30 pass (axe 0 violations in 204 captures; Lighthouse 85–100) and the e2e suite. I made no code changes.

## 1. Executive summary

| Area | Status | Why |
|---|---|---|
| Engineering | **Amber** | Solid tests and access control. Gaps: `/go` has no limit, no CSP, big pages, the hosting plan is undocumented in code, two unapplied owner steps. |
| UX | **Green/amber** | Clean automated checks. Open: legal placeholders on public pages, long plans, mid-journey drop-off unmeasured. |
| Affiliate / compliance | **Red** | The Associates-required statement is missing, and the disclosure only shows when a tag is set. No non-Amazon links. No price-drift or dead-link monitoring. |
| Merchandising | **Amber** | Clear slots for most categories. Two slots miss a tier, six items have no buy link, and common basics are absent. |

**Top 10**
1. AFF-1 Required Associates statement missing; the disclosure is hidden until a tag exists.
2. AFF-2 Not one catalog item has a non-Amazon link, so 100% of revenue depends on one program (3 sales in 180 days to keep it).
3. ENG-1 `/go` has no rate limit and writes a row per click, so click data is easy to inflate and the table can grow without bound.
4. ENG-2 `/go` redirect sets `Referrer-Policy: no-referrer-when-downgrade`, sending the full plan page URL to the store.
5. ENG-3 No Content-Security-Policy. The app renders user text (comms entries) and loads a third-party widget (Turnstile).
6. UX-1 Terms and Privacy still carry template placeholders and the counsel note (UX-34, owner-gated).
7. ENG-4 Plan page HTML is 610–870 KB in the smoke run, and Go further adds about 14–43% to the stored plan.
8. MER-1 Missing common basics (can opener, trash bags, hygiene items, multi-tool, cash note in gear) and a food slot with only a premium item.
9. AFF-3 All catalog prices carry one review date (2026-11-01) and nothing checks them, so price drift is unmonitored.
10. OWN-1 Fact-check backlog: 137 of 180 FACTCHECK.md lines are marked as needing an owner check.

## 2. Findings

| ID | Role | Area | Sev | Evidence | Why it matters | Fix |
|---|---|---|---|---|---|---|
| AFF-1 | AFF | Disclosure | **Blocker** | `lib/affiliate.ts:28` (text has no "As an Amazon Associate I earn from qualifying purchases"); `lib/plan/build.ts:1522` (shown only if `affiliate`); front page and About don't mention it (grep) | The Associates agreement needs that statement, and a reviewer sees the public pages first | Add the exact statement to the footer, About, Sources, Terms and the plan's Buy areas, always. Keep the plain-English line next to it |
| AFF-2 | AFF | Revenue | High | `affiliateUrl` set on 0 of 74 items (catalog dump) | One program, one point of failure | Add 1–2 non-Amazon programs for 10–15 core slots (owner signs up) |
| AFF-3 | AFF/MER | Prices | Medium | All `reviewedAt` = 2026-11-01; `/admin` flags stale only | Stale prices read as errors | Monthly script: re-check search results and flag items over 90 days |
| AFF-4 | AFF | Links | Medium | `buyUrl` builds `amazon.com/s?k=` searches (`lib/affiliate.ts:13`) | Search links can land on the wrong product and don't show which model we mean | Move the main pick per slot to a reviewed product link once approved |
| AFF-5 | AFF | Cart | Low | No cart feature | "Add all" needs ASINs (none stored), and Amazon-only | Not before launch (see section 5) |
| AFF-6 | AFF | Tracking | Medium | Clicks use `email_events` (`app/go/[itemId]/route.ts:30`) with `user_id` for signed-in users | Fine for privacy, but only item and time are stored, with no slot/level or stage | Store level and stage in the event (no new personal data) |
| ENG-1 | ENG | Abuse | High | `app/go/[itemId]/route.ts` has no `limit()` call (other routes do) | A script can write unlimited rows and distort click counts | Per-IP limit (e.g. 60/hour) and drop duplicates in a short window |
| ENG-2 | ENG | Privacy | Medium | `route.ts:34` sets `no-referrer-when-downgrade` on the 302 | The store receives the full `/plan/<id>` URL. Access still needs the browser session, but a plan ID should not leave the site | Use `no-referrer`, and add `noreferrer` to the Buy links |
| ENG-3 | ENG | Security | Medium | `next.config.ts:12-17` has four headers, no CSP | One more layer against XSS, which matters for text people type | Report-only CSP first, then enforce |
| ENG-4 | ENG | Perf | Medium | Smoke: `planHtmlKB` 609–873; Go-further size +14.5% avg, +40–43% for default plans (PR #42) | Slow on 4G and older phones; larger encrypted rows | Lazy-render closed tabs and stages; trim `print` data later |
| ENG-5 | ENG | Deploy | Medium | LAUNCH_PLAN says Vercel Pro; `vercel.json` has only the cron; no hosting config is documented for the other option | One deploy path is untested here | Pick the host and write one verified deploy checklist |
| ENG-6 | ENG | Owner steps | High | Migration 0011 (plan `version`) must be applied by the owner; `CI store-postgres` covers it | Live "I have this" saves rely on it | Owner step, then a post-deploy check |
| ENG-7 | ENG | Test harness | Low | `npm run smoke` reports FAIL "plan email not sent" on a plain server | Looks like a failure when it is a setup difference | Make smoke print a clear "start the server with CRON_SECRET and a data dir" message |
| ENG-8 | ENG | Observability | Medium | Error alert exists (`errorAlert.ts`), off without `OWNER_ALERT_EMAIL`; no uptime or cron-failure alert | A missed daily cron goes unnoticed for days | Free uptime ping on `/` and a cron heartbeat |
| ENG-9 | ENG | Docs | Low | Backlog table has many "Fixed per UX pass (branch… not merged)" entries | Hard to tell what shipped | One cleanup pass of the status table |
| UX-1 | UX | Trust | High | UX-34 open: Privacy/Terms placeholders | Reviewers and users read these | Owner supplies the legal name and address; counsel review |
| UX-2 | UX | Length | Medium | UX-7 deferred: 17–22 page PDFs, 51–84 steps | Drop-off after the plan, not before | Measure what people open first (section 7), then trim |
| UX-3 | UX | Focus | Low | UX-41, UX-43 deferred; UX-37 front page was 92 | Small | Revisit after real users |
| UX-4 | UX | Name | Medium | Name undecided; PR #43/#44 docs | Brand, domain and trademark block launch | See owner decisions |
| UX-5 | UX | iPhone PDF | Low | PDF download wait mark skipped on iPhone/iPad (`ShareMenu.tsx`) | A long PDF build shows no feedback there | Test on a real iPhone; consider an in-page "preparing" line |
| MER-1 | MER | Gaps | Medium | No can opener, garbage bags, duct tape, multi-tool, hygiene or menstrual items, fire blanket in `seed.ts` (grep); can opener is mentioned once in `build.ts` | People expect these in a plan | Add 6–8 low-cost items under existing slots, with FACTCHECK rows |
| MER-2 | MER | Food slot | Medium | `group: "food"` has only the premium freeze-dried item | The slot offers one expensive choice | Add essential/standard rows (bulk staples, canned and shelf-stable), or drop the group and keep the grocery list |
| MER-3 | MER | Slots | Low | `window` has no premium; `battery-house` has no essential | Compare options shows a gap | Add a row or label the gap |
| MER-4 | MER | No link | Low | Six items show no Buy link: `quake-bedside`, `mobility-kit`, `firewood`, `go-bag-basic`, `raw-land-cabin`, `morale-kit` | Deliberate for "use what you own", but `go-bag-basic` and `morale-kit` read as products | Confirm each is intended |
| MER-5 | MER | Filter stage | Medium | All three filters are `stage: "far"` (`seed.ts`, `filter-basic` and others) | A household that needs a filter gets one only in Go further; shorter plans rely on tablets and bleach | Owner to confirm; a basic filter on the 2-week list is a common ask |
| MER-6 | MER | Seasonal | Low | No seasonal merchandising layer | A hurricane or winter-storm push needs a way to show it | Use the existing tags (`hurricane`, `winter`) to order a "this season" strip, never to change safety order |
| MER-7 | MER | Price tiers | Low | Premium items run $2,200–$18,000 (`power-station-large`, `generator-standby`) | Large jumps from standard make the choice feel binary | Add a mid step where one exists |
| OWN-1 | ENG/UX | Fact checks | High | `docs/FACTCHECK.md`: 137 of 180 lines mention needing the owner | Safety content should be reviewed before real users | Owner works the list in order of safety impact |

## 3. Proposed PRs

| # | Goal | Files | Risk | Test changes | Effort | Depends on |
|---|---|---|---|---|---|---|
| P1 | Disclosure fix (AFF-1) | `lib/affiliate.ts`, `app/layout.tsx`, `app/about`, `app/sources`, `app/terms`, build.ts | Low | Disclosure always on public pages; wording tests | S | Owner OK on wording |
| P2 | `/go` hardening (ENG-1, ENG-2, AFF-6) | `app/go/[itemId]/route.ts`, `PlanView.tsx`, `ratelimit.ts` | Low | Rate limit test, header test | S | None |
| P3 | Report-only CSP (ENG-3) | `next.config.ts` | Medium (could block Turnstile) | e2e still passes | S | None |
| P4 | Plan page weight (ENG-4) | `PlanView.tsx`, tabs, `generate.ts` | Medium | Size ceilings; stage view tests | M | P2 |
| P5 | Catalog basics and food slot (MER-1/2/3/4) | `seed.ts`, FACTCHECK, pathway map | Medium (changes plans) | Pathways, levels, fuzz, pathway-map | M | Owner approves items |
| P6 | Price and link monitor (AFF-3) | new script, admin stale flag | Low | Script test | S | None |
| P7 | Non-Amazon retailer slots (AFF-2, AFF-4) | `seed.ts`/admin data | Low | `isAmazon` e-mail tests already exist | M | Owner signs up |
| P8 | Uptime and cron alert (ENG-8) | `cron/emails`, docs | Low | Readiness test | S | Host chosen |
| P9 | Smoke message and docs cleanup (ENG-7, ENG-9) | scripts, BACKLOG | Low | None | S | None |

Order: **P1, P2, P3**, then **P7, P5, P6** (revenue and quality), then **P4, P8, P9**.

## 4. Quick wins (under 1 hour)

- Add `noreferrer` to Buy links and switch the redirect to `no-referrer` (part of P2).
- Put the plain disclosure line on the front page footer.
- Make smoke print a setup hint when email isn't enabled.
- Record each item's last-checked date when you re-price it, not just once.
- Turn on `OWNER_ALERT_EMAIL` and a free uptime ping.

## 5. Not worth doing before launch

| Idea | Reason |
|---|---|
| "Add all to cart" for a stage | Needs a product ID per item (none stored) and works for one store only. Search links can't fill a cart. Revisit with 3+ sales and reviewed product links |
| Accounts and DIY tips (flags) | Owner decision: off |
| Shortening full plans and PDFs | Deferred by owner until real use shows what people read |
| Full A/B testing | Too little traffic to learn from |
| Seasonal merchandising engine | A tag-ordered strip is enough later |
| Analytics service | Own counts are enough and keep privacy simple |

## 6. Owner decisions (yes/no)

1. Approve the exact Associates sentence in all public footers? (AFF-1)
2. Sign up for one non-Amazon program for core slots? (AFF-2)
3. Add the 6–8 basic items (can opener, trash bags, hygiene, multi-tool, duct tape, fire blanket) after fact-check rows? (MER-1)
4. Add essential and standard food options, or remove the food slot? (MER-2)
5. Put a basic water filter on the 2-week list? (MER-5)
6. Accept the Go further size growth (about +40% on default plans) or trim print data? (ENG-4)
7. Choose the product name and run a trademark search before the real-user test? (UX-4)
8. Supply the legal name and mailing address, then counsel review of Terms and Privacy? (UX-1)
9. Choose the host, and confirm migration 0011 is applied? (ENG-5, ENG-6)
10. Work through the FACTCHECK "needs owner" list before launch? (OWN-1)

## 7. Measurement plan (first 30 days)

Only the app's own counts and Associates reports. No third-party scripts, no answers or addresses.

| # | Number | How it is captured |
|---|---|---|
| 1 | Starts → plans built | `questionnairesStarted` and `plansGenerated` (admin stats) |
| 2 | Plans → confirmed email | `plansWithEmail`, `confirmed`, `signups` (admin stats) |
| 3 | Plans with at least one Buy click | `affiliate_click` events divided by plans; add a plan-level flag, not a user ID |
| 4 | Clicks by item and slot level | `affiliate_click` `provider_id`; add level and stage (AFF-6) |
| 5 | Associates sales and earnings per 100 plans | Associates report (outside the app), divided by plan count |

Also watch Copy-for-AI clicks (`aiCopies`) as a measure of interest.

## 8. Risks I could not verify

- Whether Amazon will accept search-link referrals for the 3-sale rule: confirm in Associates terms.
- The referrer behavior in ENG-2 comes from reading the code and the standard redirect rules, not from a captured request.
- Page-weight numbers come from one smoke run on a non-production server.
