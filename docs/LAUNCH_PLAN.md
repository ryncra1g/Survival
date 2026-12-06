# Launch plan

The business plan and to-do list (setup without an LLC, two-week launch checklist, costs, strategy,
targets, risks, months 2–6) lives in the editable doc **ReadyPlan Launch Plan** in Claude:
https://claude.ai/artifact/2PhkwQEyQ45Wa3TNAKGS7k

## Technical go-live checklist (summary)

**The verified, step-by-step version is [DEPLOY.md](DEPLOY.md); uptime, heartbeat and catalog checks are in [MONITORING.md](MONITORING.md).** The summary below is kept short.

1. Supabase: create the project, run every file in `supabase/migrations` in order (`0001` to `0011`), then `npm run seed` (it also puts the gear stage tags and the plywood/film window item into an existing catalog: re-run it after the stage tags are merged, or every item stays on the 3-day list). **Apply `0011_plan_version.sql`** (a `version` column on plans) before launch: the live plan's "I have this" saves use it so two quick changes, even on two servers, never overwrite each other. The build does not apply it; the CI job `store-postgres` runs it on a local Postgres.
2. Resend: verify the sending domain (SPF, DKIM, DMARC) and add the webhook (`/api/webhooks/resend`).
3. Cloudflare Turnstile: create a widget for the domain.
4. Vercel (Pro plan for commercial use): import the repo, set every variable in `.env.example`, deploy, attach the domain.
5. Set `MAILING_ADDRESS`, `ADMIN_EMAILS`, `NEXT_PUBLIC_LEGAL_NAME`, `CRON_SECRET`, `APP_ENCRYPTION_KEY`, `SESSION_SECRET`.
6. Smoke test on a phone: build a plan, email it, open it in Gmail and iOS Mail, check both PDFs, unsubscribe, delete data.
7. In `/admin`: mark catalog items reviewed; after Amazon Associates approval, paste the tag.
8. Have a lawyer review `/terms` and `/privacy` (templates).

- **Error alerts (optional):** set `OWNER_ALERT_EMAIL` in the hosting environment to get an email for every unhandled server error in production (route, time and error, no personal data, at most 6 an hour per server and the same error once per 30 minutes). Missing = off. Verified end to end with a throwing route (the alert email is a file in `.data/outbox` in demo mode).
