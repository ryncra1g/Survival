import { reviewState } from "@/lib/catalog/health";
import type { CatalogItem } from "@/lib/catalog/types";

/**
 * Which catalog items the public shop may show.
 *  - Never an inactive item, an item the engine would hide as stale, or an item with no Buy destination.
 *  - Production (a real database) shows only items the owner marked "Reviewed for the public shop" in /admin (the "shop:ok" tag).
 *  - The demo (no database keys) shows all of them, so the owner can see the whole shop before reviewing.
 */
export function shopVisible(item: CatalogItem, opts: { demo: boolean; today: string; staleAfterDays: number; hasBuyLink: boolean }): boolean {
  if (!item.active || !opts.hasBuyLink) return false;
  if (reviewState(item, opts.today, opts.staleAfterDays) === "hidden") return false;
  return opts.demo || item.shopOk === true;
}
