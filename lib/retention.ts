/** How long data is kept (docs/review/legal-2026-11-30.md; the Privacy page says the same). Run by the daily cron (app/api/cron/emails/route.ts). */
export const RETENTION = {
  /** Plans and questionnaires with no confirmed email are deleted this many days after last use. */
  staleDays: 30,
  /** Email delivery and click records are deleted after this many days (12 months). */
  emailEventDays: 365,
} as const;
