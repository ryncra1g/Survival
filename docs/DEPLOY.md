# Deploy checklist (verified against the repo, 2026-12-06)

One path: **Vercel (Pro plan, needed for commercial use) + Supabase + Resend + Cloudflare Turnstile.** Do the steps in order. The owner-only steps are marked **(owner)**.

## 0. Before anything
1. **(owner)** The product name is **Porchlight Prep** (chosen 2026-12-09; `docs/naming/DECISION.md`). It is also the built-in default in `lib/brand.ts`, but set `NEXT_PUBLIC_BRAND_NAME=Porchlight Prep` in the build environment so it is explicit (it is read at build time). Check a local `.env.local` does not still override it. The production build refuses the retired working name "ReadyPlan" on Vercel (`VERCEL_ENV=production`) and on other hosts when `DEPLOY_ENV=production` (`next.config.ts`). Website only for now; open name items (domain, handles, attorney review) are in `docs/naming/DECISION.md`.
2. **(owner)** Set `NEXT_PUBLIC_LEGAL_NAME` (needs the owner's legal name; until then the Terms say "the operator of Porchlight Prep") and `MAILING_ADDRESS`. Have a lawyer review `/terms` and `/privacy` (questions are in `docs/legal/COUNSEL_QUESTIONS.md`).
3. Run `/release-check` (lint, tests, readiness, build, e2e, smoke, links, reviews) on the commit you will deploy.

## 1. Supabase
1. Create the project. Run the files in `supabase/migrations/` **in this order** (the CI job `store-postgres` applies the same list on a local Postgres):
   `0001_init`, `0002_anonymous_start`, `0003_optional_email`, `0004_plan_checks`, `0005_plan_consent`, `0006_plan_inventory`, `0007_user_places`, `0008_reminder_prefs`, `0009_catalog_fields`, `0010_click_counts`, `0011_plan_version`, `0012_last_used_at`.
2. **(owner)** Apply `0011_plan_version.sql` and `0012_last_used_at.sql` before launch: the live plan's "I have this" saves use the `version` column, and the 30-day deletion reads `last_used_at`. The build does not apply migrations.
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (server only; never `NEXT_PUBLIC_`).
4. With those set, run `npm run seed` once. Re-run it after any release that changes catalog items or stage tags (it also writes the stage tags and the window item into an existing catalog). Items added to the seed are not in a live catalog until you do.

## 2. Resend (email)
1. Verify the sending domain: SPF, DKIM, DMARC. Set `RESEND_API_KEY` and `EMAIL_FROM`.
2. Add the webhook `https://<domain>/api/webhooks/resend` and set `RESEND_WEBHOOK_SECRET`.
3. Send yourself a plan: open it in Gmail and iOS Mail, check both PDFs, unsubscribe, delete your data.

## 3. Cloudflare Turnstile
Create a widget for the domain. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. The site sends a Content-Security-Policy in report-only mode that allows `challenges.cloudflare.com` (`next.config.ts`).

## 4. Vercel
1. Import the repo. Set every variable below, then deploy and attach the domain.
2. **`APP_URL` must start with `https://`** (session cookies are Secure only then). Check: `APP_URL=https://<domain> npx tsx scripts/check-app-url.ts` must not print FAIL.
3. **Schedule the daily job.** It is in `vercel.json` (`/api/cron/emails`, 15:17 UTC). Vercel sends `Authorization: Bearer $CRON_SECRET`, so `CRON_SECRET` must be set (without it the route answers 401 and nothing runs). This one job sends the follow-up emails **and does the 30-day deletion of plans with no confirmed email, the purge of unconfirmed sign-ups, and the 12-month email-record purge**. The Privacy and Terms promise ("30 days after you last used it") is not true until it runs. On a non-Vercel host, schedule a daily `GET` with that header. Confirm in the Vercel cron log after the first day (the JSON reply shows `purgedAnonymous`, `purgedUnconfirmed`, `purgedEmailEvents`).
4. Feature flags `ACCOUNTS_ENABLED` and `DIY_TIPS_ENABLED` stay **off** (`false`, or unset) until you decide otherwise. Check both in the Vercel environment before the first deploy.
5. **Encryption key.** Set `APP_ENCRYPTION_KEY` (32+ random bytes) before the first plan is saved, and keep a copy somewhere safe and separate: if it is lost or changed, every stored answer, plan and communications-plan entry becomes unreadable.
6. **Supabase row-level security.** `0001_init` enables RLS on all eight tables with no policies, so the public (anon) key can read nothing; only the server's service-role key reads the database. In the Supabase dashboard confirm RLS shows **enabled** on every table, never put the service-role key in a `NEXT_PUBLIC_` variable, and do not add anon policies.

### Variables (from `.env.example`)
| Variable | Needed in production | Notes |
|---|---|---|
| `APP_URL` | yes | https address |
| `APP_ENCRYPTION_KEY` | yes | 32+ random bytes; changing it makes stored answers unreadable |
| `SESSION_SECRET` | yes | |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | yes | empty = demo file store (never in production) |
| `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `EMAIL_FROM` | yes | empty key = emails go to `.data/outbox` |
| `MAILING_ADDRESS` | yes | CAN-SPAM footer |
| `NEXT_PUBLIC_BRAND_NAME` | yes | `Porchlight Prep`; build-time |
| `NEXT_PUBLIC_LEGAL_NAME` | yes | the owner's legal name; shown in the Terms; not set yet |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | yes | |
| `ADMIN_EMAILS` | yes | who may open `/admin` |
| `CRON_SECRET` | yes | |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | optional | without a key the template wording is used |
| `OWNER_ALERT_EMAIL` | recommended | error alerts (route, time, error; no personal data); empty = off |
| `CRON_HEARTBEAT_URL` | recommended | the daily job pings it after it runs, so a monitor notices if it stops; see `docs/MONITORING.md` |
| `DEPLOY_ENV` | other hosts only | `production` on a non-Vercel host |
| `ACCOUNTS_ENABLED`, `DIY_TIPS_ENABLED` | no | leave off (`false`) |

## 5. After the first deploy
1. Open `https://<domain>/api/health` (expect `{"ok":true}`) and set up the uptime monitor and heartbeat in `docs/MONITORING.md`.
2. In `/admin`: mark catalog items reviewed; after Amazon Associates approval, paste the tag. Confirm the Associates statement wording on Amazon's page matches `AMAZON_STATEMENT` in `lib/affiliate.ts`.
3. Smoke on a phone: build a plan, email it, open both PDFs, comms fill-in, delete data.
4. Run `npm run catalog-health` monthly.

## 6. Session cookie (from PR D: sliding session)
- The cookie `rp_session` is signed (HMAC with `SESSION_SECRET`), `HttpOnly`, `SameSite=Lax`, and `Secure` when `APP_URL` is https.
- Signed-in (full) sessions last a fixed 30 days. Anonymous and draft sessions (a plan with no confirmed email) are renewed for another 30 days when the plan is used, at most once a day, and never past `MAX_SESSION_DAYS` (90) from when the session was made (`lib/server/session.ts`). No environment variable controls this; changing it is a code change.
- Changing `SESSION_SECRET` signs everyone out (anonymous plans stay on the server but stop opening in their browsers until they expire at 30 days of non-use). Keep it stable between deploys.
- Check after the first deploy: open a plan on the real domain and confirm the cookie has `Secure` and `HttpOnly`.
