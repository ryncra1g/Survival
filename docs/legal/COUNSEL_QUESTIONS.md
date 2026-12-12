# Questions for counsel

Prepared 2026-12-09. **Docs only: no legal text was changed.** Each item gives the exact wording as it is in the code today, where it appears, and what is unclear. These are questions, not advice; the product name (Porchlight Prep) is read from `BRAND` and shown here as "the product". `TERMS_VERSION` is `2026-11-30` (`lib/legal.ts`).

Sources for the facts below: `docs/audit/CLAIMS_AUDIT.md` (2026-12-08) and the code.

## 1. Privacy page still says "Template"
- **Where:** `app/privacy/page.tsx`, under the heading.
- **Exact text:** "Template — have counsel review before launch."
- **Ask:** review the whole Privacy policy; then the owner removes the line. Nothing else may go live as "reviewed" until then.

## 2. "Answers and plans are encrypted" while check-offs and email addresses are not
- **Where:** Privacy, "How we protect it": "Answers and plans are encrypted in our database with AES-256-GCM, on top of our provider's encryption at rest. Answers never appear in web addresses. Only our servers can read the database." Also About ("Your answers are encrypted") and the consent box ("They're encrypted, never sold…").
- **What the code does:** sealed (AES-256-GCM): questionnaire answers, the plan, computed quantities, the consent record, the inventory (which also holds the communications-plan entries) and saved places. **Not sealed:** the plan's check-offs (`plans.checks`: step ids and true/false) and email addresses (needed to send mail and sign in; protected by the provider's encryption at rest and by RLS).
- **Ask:** is the current wording acceptable, or should the policy say which fields are not application-encrypted? (The claims audit rates the wording as accurate for answers and plans, and silent on the two exceptions.)

## 3. The IP-address line
- **Where:** Privacy, "What we collect".
- **Exact text:** "Your IP address, used briefly to limit abuse. We don't keep it with your plan."
- **What the code does:** rate limits are keyed on the address; the keys live in the `rate_limits` table until their window ends. Nothing ties an IP to a plan row.
- **Ask:** is "briefly" specific enough (retention period?), and does the abuse-prevention use need a stated legal basis for any EU/UK visitor?

## 4. The GDPR/CCPA claim
- **Where:** Privacy, "Your choices".
- **Exact text:** "…sign in at My plan to export your data as JSON or delete it permanently (GDPR/CCPA). If you didn't, there is nothing to export: your plan is deleted automatically after 30 days."
- **What the code does:** a signed-in, confirmed account can export JSON and delete everything (`/api/account/…`). There is no flow for an access or deletion request from someone without an account, and no stated process for other rights (correction, objection, "do not sell/share" signal), no named controller or EU/UK representative, and no stated response time.
- **Ask:** does citing "GDPR/CCPA" create obligations the process does not meet? Should the text name the laws at all, or describe the rights and a contact route?

## 5. The 30-day retention wording (and the code that now matches it)
- **Where:** Privacy ("If you don't confirm an email, we delete your plan 30 days after you last used it."), Terms ("…your plan is deleted automatically 30 days after you last used it."), the Start page ("If you don't confirm an email, they're deleted after 30 days."), Help, and the "saved on this device for 30 days" lines in `lib/copy.ts`.
- **Owner decision (2026-12-09):** the code is fixed to match "30 days after you last used it" (PR A: opening a plan, check-offs, inventory, communications-plan edits and recompute restart the clock for plans with no confirmed email). The 12-month email-record purge is unchanged.
- **Open points for counsel:** (a) the browser session cookie: anonymous and draft session cookies now renew with use, at most once a day, capped at 90 days from creation (`MAX_SESSION_DAYS`, `lib/server/session.ts`); signed-in sessions stay fixed at 30 days; only the main plan page and the plan routes renew the cookie (the inventory, maintenance and places pages restart the server clock but not the cookie); claiming a plan for an email creates a new draft session and restarts the 90-day count. The Privacy page still says the cookie "lasts 30 days" and was not edited here, so counsel should say whether that wording is enough or must name the renewal and the 90-day cap. (The server-side clock is separate: it counts from the later of when the answers last changed and when the plan was last opened or used, `questionnaires.last_used_at`, migration 0012.); (b) the Start page and Help lines say "30 days" without "after you last used it"; (c) the daily job that does the deletion must be scheduled in production (`/api/cron/emails` with `CRON_SECRET`); until it is, the wording is not true.

## 6. Terms review
- **Where:** `app/terms/page.tsx` (version `2026-11-30`). The page has no "template" note, but it has not been reviewed by counsel.
- **Points to look at:** the clickwrap flow and separate health-consent box (`lib/legal.ts`, `checkConsent`; the consent record, version and timestamps, is saved with the plan); the "as is" and limitation-of-liability clauses; the emergency-advice disclaimers; who "we" is while no legal name is set ("the operator of the product"); governing law, dispute terms and acceptable use (none stated in the Terms today); the affiliate-links paragraph.
- **Ask:** review and tell the owner whether a substantive change needs `TERMS_VERSION` bumped (it re-records consent for new plans).

## 7. The Amazon Associates disclosure sentence
- **Where:** `lib/affiliate.ts` (`AMAZON_STATEMENT`), shown beside Buy links on the plan, in step details and on Sources.
- **Exact text:** "As an Amazon Associate I earn from qualifying purchases."
- **Also:** "The product earns a commission when you buy through Buy links, at no extra cost to you. Recommendations come from the specs and your household, not from commissions." (`lib/affiliate.ts`), and on Sources: "Commission never changes which items are recommended or their order. Emails and PDFs never contain Amazon links."
- **Ask:** the sentence uses "I" while the site speaks as "we" and the operator is not yet named; does it match the Associates Operating Agreement wording required for the final operator (an individual or an LLC)? Is the FTC-style disclosure placement (near each Buy link) enough?
- **Owner step:** confirm the wording on Amazon's own page after Associates approval (`docs/DEPLOY.md`).

## 8. Mailing address and legal name
- **Where:** the email footer (`MAILING_ADDRESS`, required for commercial email) and the Terms ("provided by {owner}", from `NEXT_PUBLIC_LEGAL_NAME`). Privacy "Contact": "Write to the mailing address in the footer of any [product] email."
- **State today:** neither is set. The footer shows a placeholder and the Terms say "the operator of [product]".
- **Ask:** what legal name and address should appear; is a registered-agent or PO box address acceptable for the CAN-SPAM footer and as the privacy contact?

## 9. The communications plan stores typed contacts and meeting places next to "never ask for a street address"
- **Where (the promise):** Questionnaire ZIP screen: "We never ask for your street address."; About: "The questions ask for your ZIP code, never your street address, and never a diagnosis."; Privacy: "We never ask for a street address to build your plan." and, under Addresses, "…The meeting places you type into the communications plan are saved with your plan, as described above. If you tap a map link, the address you typed is sent to Google Maps."
- **What the code does:** the communications plan on the plan page has free-text fields (contact names and phone numbers, meeting places, school or daycare pickup). Nothing stops someone typing a full street address into a meeting-place field. The entries are stored sealed with the plan, printed on the PDF and fridge sheet, never put in an email, sent to the AI writer or used for marketing, and deleted with the plan. The "Neighbors" box on the plan saves nothing (a blank print box).
- **Ask:** is "we never ask for a street address to build your plan" still accurate, given the meeting-place field can hold one? Should the field label or the policy say so? Does the Google Maps tap (third-party transfer of typed text) need more than the sentence already there?

## Also worth a look (from the claims audit)
- Privacy says a cookie "lasts 30 days" and the Start/Help pages say plans are "saved on this device for 30 days": see item 5.
- The Sources page says the safety guidance "follows these official sources". Every row in `docs/FACTCHECK.md` is still "needs owner"; nothing is approved. The owner is reviewing a checklist.
