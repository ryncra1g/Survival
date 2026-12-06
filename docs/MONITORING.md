# Monitoring: uptime, the daily job, and the catalog

All free. Nothing here sets an environment value for you; the two values below are yours to set at the host.

## 1. Is the site up? (`/api/health`)
`GET /api/health` answers `200 {"ok":true}` and does no work (no database, no user data). Point a free uptime monitor at it:
1. Create a free account at an uptime service (for example UptimeRobot or Better Stack).
2. New monitor, type HTTPS, URL `https://<your domain>/api/health`, every 5 minutes, alert to your email.
3. Optional second monitor on `https://<your domain>/` (the front page) with the keyword check "emergency plan" off; one is enough to start.

## 2. Did the daily job run? (cron heartbeat)
The daily job (`/api/cron/emails`, scheduled in `vercel.json`) sends reminders and runs the 30-day purge. If it stops, nothing alerts you. To get an alert:
1. In a free heartbeat service (for example Healthchecks.io) create a check with a 1-day period and a 6-hour grace time. Copy its ping address (it starts with `https://`).
2. Set `CRON_HEARTBEAT_URL` to that address in the hosting environment, then redeploy. Unset means off; an address that doesn't start with `https://` is ignored.
3. When the job finishes, it sends one bare GET to that address (no body, no data). If the monitor is down the job still succeeds. If no ping arrives in a day plus grace, the service emails you.

## 3. Are prices and links fresh? (`npm run catalog-health`)
- Lists catalog items not reviewed in over 90 days (the same warning shows in `/admin/catalog`, with a count at the top). The engine still hides an item from NEW plans at 183 days; that limit is unchanged.
- Checks every official link and each item's own non-Amazon affiliate URL. 404 and 410 are dead; other failures are listed as "could not confirm" (some sites block scripts). Amazon search links are not fetched.
- `npm run catalog-health -- --live` reads the live catalog through the configured store. Exit code 1 means a dead link or a hidden item.
- Suggested: run it monthly, re-check the prices of the items it lists, then use Mark reviewed in `/admin/catalog`.

## 4. Error alerts
`OWNER_ALERT_EMAIL` (see `lib/server/errorAlert.ts`) emails you for unhandled server errors. Also optional and off until you set it.
