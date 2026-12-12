import type { CatalogItem } from "./types";

/**
 * "Essentials": the must-haves. An item the catalog marks essential, or one in the life-safety phase (phase 1: CO alarms, water,
 * first aid, light, alerts…). An optional extra is never an essential. The "Essentials only" filter on the Supplies tab and the
 * Store only hides the other rows on screen; it never changes a total, a count or what the plan recommends.
 */
export const isEssential = (it: Pick<CatalogItem, "essential" | "phase" | "optional">): boolean => !it.optional && (it.essential === true || it.phase === 1);
