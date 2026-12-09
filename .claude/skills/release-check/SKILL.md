---
name: release-check
description: Run the full pre-release check (types, unit + safety tests, production build, browser tests, 10-household smoke loop, sample + demo rebuild) and report pass/fail. Use before any deploy or when asked "is it ready to ship?".
---

# Release check

0. **Name check:** the product name is Porchlight Prep (the default in `lib/brand.ts`; `NEXT_PUBLIC_BRAND_NAME` should be set to it
   in the deploy environment so it is explicit). If the deploy environment sets `NEXT_PUBLIC_BRAND_NAME` to "ReadyPlan" (the retired
   working name, already used by another emergency-planning app), STOP: a production deploy is not allowed (`next.config.ts` also
   refuses it). Everything else below can still run for a preview.

0b. **Address check:** the production `APP_URL` must start with `https://` (session cookies are Secure only on https; see `lib/server/env.ts`).
   Run `APP_URL=<the production APP_URL> npx tsx scripts/check-app-url.ts` (PowerShell: `$env:APP_URL="<the production APP_URL>"; npx tsx scripts/check-app-url.ts`). If it prints FAIL, STOP: a production deploy is not allowed.
   (The local smoke loop below uses http://localhost and is not the production address.)

Run these in order from the repo root. Stop at the first failure, show its output, and fix it (or report it) before continuing.

1. `npm run lint` — type-check must be clean.
2. `npm test` — all unit, safety (incl. 300-household fuzz), persona and affiliate tests.
2b. **Production readiness:** `npx vitest run tests/readiness.test.ts`. The daily cron route must send the reminder emails and run the 30-day purge when it has `CRON_SECRET` (and 401 without it), and `npm run seed` must write the gear stage tags. (Also part of `npm test`; run it on its own so a failure is clearly named.)
3. `npx next build` — production build.
4. `npm run test:e2e` — browser tests on an iPhone viewport.
5. Smoke loop:
   ```
   rm -rf .data/loop
   READYPLAN_DATA_DIR=.data/loop APP_URL=http://localhost:3300 ADMIN_EMAILS=admin@example.com CRON_SECRET=loop npx next start -p 3300 &
   npm run smoke
   ```
   All 10 lines must say PASS. Stop the server afterwards.
6. `npm run sample` and `npm run demo` — regenerate the sample plan and the shareable demo.
6b. Official links: open each URL in `ALL_OFFICIAL_LINKS` (`lib/zip/resources.ts`) and confirm it is the right
   government page. Fix or remove any that moved.
7. Run the `/code-review` and `/security-review` skills on the changes since the last release.

Report a short table: step → pass/fail → notes. Then list anything that changed user-visible behaviour, so the owner can re-check it on a phone.
