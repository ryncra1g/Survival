import { buyUrl } from "@/lib/affiliate";
import type { CatalogItem, Level } from "@/lib/catalog/types";
import { usd } from "@/lib/plan/format";
import type { RuleConstants } from "@/lib/rules/constants";
import { isEssential } from "@/lib/catalog/essentials";
import { alsoHelps, type NeedRef } from "./crossover";
import { itemsAtLevel } from "./levels";
import { itemsForNeed, type Need } from "./needs";
import { rankItems } from "./rank";
import { shopVisible } from "./visible";
import { WHY } from "./why";

/** What the page shows for one item: our own words and our own price range, never a store's photo, price, rating or review. */
export interface ShopItem {
  id: string;
  name: string;
  /** Why it is on the list. */
  why: string;
  /** "What to look for": the catalog spec. */
  spec: string;
  /** Our own estimate of a typical price range, per unit. */
  price: string;
  /** The same range as numbers (USD, per unit), for a kit card's "about $X to $Y for the rest". */
  low: number;
  high: number;
  /** The other shop lists this item is on ("Also helps with"), computed from the lists. */
  also: NeedRef[];
  /** Every list this item is on (My list's "Covers"). */
  needs: NeedRef[];
  /** For My list's warnings: the slot it fills and what it replaces (the plan's own group and excludes). */
  group?: string;
  excludes?: string[];
  /** Always /go/<id>: the tracked redirect. Never a store address. */
  href: string;
  /** A licensed professional installs it. */
  installed: boolean;
  phase: 1 | 2 | 3;
  /** A must-have (lib/catalog/essentials.ts), for the "Essentials only" view. */
  ess?: boolean;
  /** An optional extra: listed in the Optional section at the end, never added by a card's "Add the ones I need". */
  optional?: boolean;
}

export interface ShopGroup {
  /** The optional section at the end sets this; its phase is only used for the order. */
  optional?: boolean;
  phase: 1 | 2 | 3;
  heading: string;
  items: ShopItem[];
}

export const PHASE_HEADING: Record<1 | 2 | 3, string> = {
  1: "Safety and water first",
  2: "Power and food",
  3: "Comfort and extras",
};

export const isInstalled = (it: Pick<CatalogItem, "name" | "spec">) => /professionally installed/i.test(it.name) || /installed (with permits )?by a licensed/i.test(it.spec);
const price = (it: CatalogItem) => (it.priceLow === it.priceHigh ? usd(it.priceLow) : `${usd(it.priceLow)} to ${usd(it.priceHigh)}`);

export function toShopItem(it: CatalogItem, current?: string): ShopItem {
  return { also: alsoHelps(it, current), needs: alsoHelps(it), id: it.id, name: it.name, why: WHY[it.id] ?? it.spec, spec: it.spec, group: it.group, excludes: it.excludes, price: `Estimate: ${price(it)}`, low: it.priceLow, high: it.priceHigh, href: `/go/${it.id}`, installed: isInstalled(it), phase: it.phase, ...(it.optional ? { optional: true } : {}), ...(isEssential(it) ? { ess: true } : {}) };
}

/**
 * The shop's groups for one need at one level: the need's items, the review gate and the Buy-link gate, the level, then ranked
 * safety first and by the plan's priority order (lib/shop/rank.ts, which never sees a price or a link) and grouped by phase.
 */
export function buildShop(
  need: Need,
  catalog: readonly CatalogItem[],
  opts: { level: Level; demo: boolean; today: string; constants: Pick<RuleConstants, "affiliate" | "catalog" | "budget"> },
): ShopGroup[] {
  const tag = opts.constants.affiliate.amazonTag;
  const shown = itemsForNeed(need, catalog).filter((it) =>
    shopVisible(it, { demo: opts.demo, today: opts.today, staleAfterDays: opts.constants.catalog.staleAfterDays, hasBuyLink: buyUrl(it, tag) !== null }),
  );
  const ranked = rankItems(itemsAtLevel(shown, opts.level, opts.constants.budget.tierBySpending));
  const groups: ShopGroup[] = [];
  for (const phase of [1, 2, 3] as const) {
    const items = ranked.filter((it) => it.phase === phase && !it.optional).map((it) => toShopItem(it, need.slug));
    if (items.length) groups.push({ phase, heading: PHASE_HEADING[phase], items });
  }
  // Optional extras come last, in their own section.
  const extras = ranked.filter((it) => it.optional).map((it) => toShopItem(it, need.slug));
  if (extras.length) groups.push({ phase: 3, optional: true, heading: "Optional extras", items: extras });
  return groups;
}
