import type { CatalogItem } from "./types";

/**
 * Row mapping between CatalogItem and the gear_catalog table (migrations 0001 + 0009).
 * Every CatalogItem field round-trips: catOut(catIn(item)) deep-equals item (tests/catalog-db.test.ts), and the
 * Postgres-backed store test re-seeds the whole catalog and compares (tests/store.supabase.test.ts).
 * Optional fields are left out (not set to undefined) when the row has nothing, so a seed item comes back exactly.
 */
export interface CatalogDb {
  id: string;
  category: string;
  name: string;
  spec: string;
  models: string[];
  price_low: number;
  price_high: number;
  tier: number;
  phase: 1 | 2 | 3;
  priority: number;
  qty: string;
  tags: string[];
  essential: boolean;
  item_group: string | null;
  /** 0009 (CAT-01): Essential / Standard / Premium within the group. */
  level: "essential" | "standard" | "premium" | null;
  /** 0009 (CAT-01): item ids this item replaces when chosen. Empty array when none. */
  excludes: string[];
  requires_group: string | null;
  bundle: boolean;
  affiliate_url: string | null;
  notes: string;
  active: boolean;
  reviewed_at: string;
}

/** The stage tag rides in `tags` ("stage:d3", "stage:w2", "stage:far"), so the catalog table needs no new column. A row with none keeps no stage. */
const STAGE_TAG = /^stage:(d3|w2|far)$/;
const stageOf = (tags: string[] | null): "d3" | "w2" | "far" | undefined => {
  const m = (tags ?? []).map((t) => STAGE_TAG.exec(t)).find(Boolean);
  return m ? (m[1] as "d3" | "w2" | "far") : undefined; // no tag: itemStage() uses the seed's stage for that id, else 2 weeks
};

/** The store name and product id ride in `tags` too ("provider:Walmart", "pid:B0ABCDEFGH"): no new column, no migration. */
const PROVIDER_TAG = /^provider:(.+)$/;
const PID_TAG = /^pid:(.+)$/;
/** "shop:ok" rides in `tags` too: the owner has reviewed the item for the public shop (typed in the Tags field, or the checkbox). */
const SHOP_TAG = "shop:ok";
const OPTIONAL_TAG = "optional";
const RIDES = (t: string) => STAGE_TAG.test(t) || PROVIDER_TAG.test(t) || PID_TAG.test(t) || t === SHOP_TAG || t === OPTIONAL_TAG;
const tagValue = (tags: string[] | null, re: RegExp) => (tags ?? []).map((t) => re.exec(t)).find(Boolean)?.[1];

const stageField = (tags: string[] | null) => {
  const stage = stageOf(tags);
  return stage ? { stage } : {};
};

export const catOut = (r: CatalogDb): CatalogItem => ({
  id: r.id,
  category: r.category,
  name: r.name,
  spec: r.spec,
  models: r.models ?? [],
  priceLow: Number(r.price_low),
  priceHigh: Number(r.price_high),
  tier: r.tier,
  phase: r.phase,
  priority: r.priority,
  qty: /^\d+$/.test(r.qty) ? Number(r.qty) : r.qty,
  tags: (r.tags ?? []).filter((t) => !RIDES(t)),
  ...stageField(r.tags),
  ...((r.tags ?? []).includes(SHOP_TAG) ? { shopOk: true } : {}),
  ...((r.tags ?? []).includes(OPTIONAL_TAG) ? { optional: true } : {}),
  ...(tagValue(r.tags, PROVIDER_TAG) ? { provider: tagValue(r.tags, PROVIDER_TAG) } : {}),
  ...(tagValue(r.tags, PID_TAG) ? { productId: tagValue(r.tags, PID_TAG) } : {}),
  essential: r.essential,
  ...(r.item_group ? { group: r.item_group } : {}),
  ...(r.level ? { level: r.level } : {}),
  ...(r.excludes?.length ? { excludes: r.excludes } : {}),
  ...(r.requires_group ? { requiresGroup: r.requires_group } : {}),
  ...(r.bundle ? { bundle: true } : {}),
  affiliateUrl: r.affiliate_url,
  notes: r.notes,
  active: r.active,
  reviewedAt: String(r.reviewed_at).slice(0, 10),
});

export const catIn = (i: CatalogItem): CatalogDb => ({
  id: i.id,
  category: i.category,
  name: i.name,
  spec: i.spec,
  models: i.models,
  price_low: i.priceLow,
  price_high: i.priceHigh,
  tier: i.tier,
  phase: i.phase,
  priority: i.priority,
  qty: String(i.qty),
  tags: [...i.tags.filter((t) => !RIDES(t)), ...(i.stage ? [`stage:${i.stage}`] : []), ...(i.shopOk || i.tags.includes(SHOP_TAG) ? [SHOP_TAG] : []), ...(i.optional || i.tags.includes(OPTIONAL_TAG) ? [OPTIONAL_TAG] : []), ...(i.provider ? [`provider:${i.provider}`] : []), ...(i.productId ? [`pid:${i.productId}`] : [])],
  essential: i.essential,
  item_group: i.group ?? null,
  level: i.level ?? null,
  excludes: i.excludes ?? [],
  requires_group: i.requiresGroup ?? null,
  bundle: !!i.bundle,
  affiliate_url: i.affiliateUrl,
  notes: i.notes,
  active: i.active,
  reviewed_at: i.reviewedAt,
});
