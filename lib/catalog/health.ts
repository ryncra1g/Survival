import type { CatalogItem } from "./types";

/**
 * Re-check window for prices and links (audit AFF-3). An item not reviewed in this many days is flagged "due for a re-check" in
 * /admin and by `npm run catalog-health`. This is only a warning: the rules engine still hides an item from NEW plans at
 * `catalog.staleAfterDays` (183), and that is unchanged.
 */
export const REVIEW_DUE_DAYS = 90;

const DAY = 86_400_000;
export const daysSince = (reviewedAt: string, today: string) => (Date.parse(today) - Date.parse(reviewedAt)) / DAY;

export type ReviewState = "ok" | "due" | "hidden";
/** ok: reviewed within 90 days; due: over 90; hidden: over the engine's hide limit (an unreadable date counts as hidden). */
export function reviewState(item: Pick<CatalogItem, "reviewedAt">, today: string, hideAfterDays: number, dueAfterDays = REVIEW_DUE_DAYS): ReviewState {
  const d = daysSince(item.reviewedAt, today);
  if (!Number.isFinite(d) || d > hideAfterDays) return "hidden";
  return d > dueAfterDays ? "due" : "ok";
}

export function reviewReport(items: CatalogItem[], today: string, hideAfterDays: number) {
  const active = items.filter((i) => i.active);
  const by = (s: ReviewState) => active.filter((i) => reviewState(i, today, hideAfterDays) === s).map((i) => i.id);
  return { checked: active.length, due: by("due"), hidden: by("hidden") };
}

/** The links worth checking by script: official pages and each item's own non-Amazon affiliate URL. Amazon search links are never fetched. */
export function itemLinksToCheck(items: CatalogItem[], isAmazon: (u: string) => boolean): { id: string; url: string }[] {
  return items.filter((i) => i.active && i.affiliateUrl && !isAmazon(i.affiliateUrl)).map((i) => ({ id: i.id, url: i.affiliateUrl! }));
}
