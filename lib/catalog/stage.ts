import { SEED_CATALOG } from "./seed";
import type { CatalogItem, StageTag } from "./types";

const SEED_STAGE = new Map<string, StageTag>(SEED_CATALOG.flatMap((i) => (i.stage ? [[i.id, i.stage] as [string, StageTag]] : [])));

/**
 * The list an item first appears in. The item's own stage tag; if the database row has none (production not re-seeded yet), the
 * stage the seed gives that id; an item the seed doesn't know defaults to 2 weeks. Never the 3-day list by default.
 */
export const itemStage = (it: Pick<CatalogItem, "id" | "stage">): StageTag => it.stage ?? SEED_STAGE.get(it.id) ?? "w2";
