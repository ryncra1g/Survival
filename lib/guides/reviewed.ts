/**
 * The one date every guide shows as "Last reviewed". Update it when you have re-read the guides (docs/CONTENT_REFRESH.md);
 * the sitemap uses it too. ISO date, UTC.
 */
export const GUIDES_LAST_REVIEWED = "2026-12-09";

export const reviewedLabel = (iso = GUIDES_LAST_REVIEWED) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
