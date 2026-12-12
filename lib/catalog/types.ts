import { z } from "zod";

/**
 * Conditions under which a catalog item is relevant. The rules engine computes the set of
 * active tags for a household; an item is a candidate when ALL of its `tags` are active
 * (an item with no tags applies to everyone). Tags prefixed with "!" must NOT be active.
 */
export const CATALOG_TAGS = [
  "house_or_townhouse",
  "apartment",
  "recommend_generator",
  "has_generator",
  "owns_generator",
  "owns_standby",
  "owns_solar",
  "earthquake",
  "wildfire",
  "flood",
  "tornado",
  "mobility",
  "fuel_furnace",
  "needs_backup_heat",
  "wood_heat",
  "winter",
  "hot_climate",
  "hurricane",
  "flood_basement",
  "well",
  "medical_device",
  "diapers",
  "infant",
  "children",
  "pets",
  "evacuation",
  "raw_land",
  "vehicles",
  "ev",
  "needs_alt_cooking",
  "long_scenario",
  "needs_filter",
  "large_storage",
  "short_on_space",
  "bike",
] as const;

/**
 * Which list an item first appears in: "d3" (the 3-day list), "w2" (2 weeks and longer) or "far" (Go further only). A list includes
 * everything tagged for the shorter lists before it. A product decision (what a household needs from day 1, whatever the length),
 * not a safety claim: safety text travels with its item, and owned items keep their safety text in every stage.
 * Stored in the item's `tags` as "stage:w2" / "stage:far" (lib/catalog/db.ts), so it needs no database column.
 */
export const STAGES = ["d3", "w2", "far"] as const;
export type StageTag = (typeof STAGES)[number];
const STAGE_RANK: Record<StageTag, number> = { d3: 0, w2: 1, far: 2 };
/** (Rank a stage you got from itemStage in lib/catalog/stage.ts: a missing stage is never the 3-day list.) */
export const stageRank = (s: StageTag) => STAGE_RANK[s];
export const STAGE_LIST_NAME: Record<StageTag, string> = { d3: "3 days", w2: "2 weeks", far: "Go further" };
/** The list a plan of this many days is: 3 days, 2 weeks (14), or Go further (more). */
export const horizonStage = (days: number): StageTag => (days <= 3 ? "d3" : days <= 14 ? "w2" : "far");

export const CatalogItemSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  name: z.string().min(1),
  spec: z.string().min(1),
  models: z.array(z.string()).max(3),
  priceLow: z.number().nonnegative(),
  priceHigh: z.number().nonnegative(),
  /** 1 = fits <$500 budgets … 4 = $5,000+ only. */
  tier: z.number().int().min(1).max(4),
  phase: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Lower number = bought first within a phase. */
  priority: z.number().int().min(1).max(99),
  /** How quantity is determined. A number is a fixed count; a string names a rules-engine quantity. */
  qty: z.union([z.number().int().positive(), z.string()]),
  tags: z.array(z.string()),
  essential: z.boolean().default(false),
  /** First list the item appears in (see STAGES). Missing (an old row, a new item): the seed's stage for that id, else 2 weeks. */
  stage: z.enum(STAGES).optional(),
  /** Items sharing a group are alternatives (a "slot"): the engine picks one level; people can switch à la carte. */
  group: z.string().optional(),
  /** Level within a group: essential (cheapest that does the job), standard, premium. */
  level: z.enum(["essential", "standard", "premium"]).optional(),
  /** Item ids that no longer apply when this item is chosen (e.g. a standby generator replaces gas cans). */
  excludes: z.array(z.string()).optional(),
  /** Only include this item if an item from this group was included (e.g. gas cans need a generator). */
  requiresGroup: z.string().optional(),
  /** With requiresGroup: bought together with the group item (budget-checked as one bundle). */
  bundle: z.boolean().optional(),
  affiliateUrl: z.string().url().nullable().default(null),
  /** Which store the item's own affiliate link goes to (for example "Walmart"). Shown to the owner only; optional. */
  provider: z.string().regex(/^[A-Za-z0-9 .&'-]{1,40}$/, "Store name: letters, numbers, spaces and . & ' - only").optional(),
  /** The store's own product id (an Amazon ASIN such as B0ABCDEFGH). With an ASIN and no affiliate URL, the Buy link is the product page instead of a search. */
  productId: z.string().regex(/^[A-Za-z0-9-]{4,20}$/, "Product id: letters, numbers and hyphens, 4 to 20 characters").optional(),
  notes: z.string().default(""),
  active: z.boolean().default(true),
  /**
   * The owner has reviewed this item for the public shop (/shop). Stored in the item's `tags` as "shop:ok" (lib/catalog/db.ts),
   * so it needs no database column. Production shows only items with this set; the demo shows all. Never set by code.
   */
  shopOk: z.boolean().optional(),
  /**
   * An optional extra: never in the default list, total or progress. It is shown below the required parts of its card (as
   * "Optional: …"), with its own "I have this" and Buy. Stored in the item's `tags` as "optional" (lib/catalog/db.ts), so it needs no column.
   */
  optional: z.boolean().optional(),
  reviewedAt: z.string(), // ISO date
});

export type CatalogItem = z.infer<typeof CatalogItemSchema>;
export const LEVELS = ["essential", "standard", "premium"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABEL: Record<Level, string> = { essential: "Essential", standard: "Standard", premium: "Premium" };
