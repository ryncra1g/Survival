import { LEVELS, type CatalogItem, type Level } from "@/lib/catalog/types";

export const DEFAULT_SHOP_LEVEL: Level = "standard";
export const isShopLevel = (v: unknown): v is Level => typeof v === "string" && (LEVELS as readonly string[]).includes(v);
export const shopLevel = (v: unknown): Level => (isShopLevel(v) ? v : DEFAULT_SHOP_LEVEL);

const RANK: Record<Level, number> = { essential: 0, standard: 1, premium: 2 };

/**
 * The items to show at one level. Items in a slot (a `group`) show only the level asked for; when a slot has no item at that
 * level, the nearest lower level shows instead, and if there is none the slot is left out (the page does not push a more
 * expensive level on someone who asked for a cheaper one). Standalone items show when their budget tier fits the level
 * (`tierMax`, the same table the plan's spending levels use). Then whatever an item replaces (`excludes`) is dropped, as in the plan.
 */
export function itemsAtLevel(items: readonly CatalogItem[], level: Level, tierMax: Record<string, number>): CatalogItem[] {
  const out: CatalogItem[] = [];
  const groups = new Map<string, CatalogItem[]>();
  for (const it of items) {
    if (it.group) groups.set(it.group, [...(groups.get(it.group) ?? []), it]);
    else if (it.essential || it.tier <= (tierMax[level] ?? 2)) out.push(it);
  }
  for (const g of groups.values()) {
    const fit = g
      .filter((it) => RANK[it.level ?? "standard"] <= RANK[level])
      .sort((a, b) => RANK[b.level ?? "standard"] - RANK[a.level ?? "standard"])[0];
    if (fit) out.push(fit);
  }
  const replaced = new Set(out.flatMap((it) => it.excludes ?? []));
  return out.filter((it) => !replaced.has(it.id));
}
