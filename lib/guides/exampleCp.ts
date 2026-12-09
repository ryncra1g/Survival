import { DEFAULT_ANSWERS } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { computePlan } from "@/lib/rules/engine";

/** A plain house household, computed once, so guides can quote the plan's own text (neighbor steps, maintenance items) instead of retyping it. */
export const EXAMPLE_CP = computePlan({ ...DEFAULT_ANSWERS, zip: "11746", homeType: "house", backupPower: "portable_generator" }, DEFAULT_CONSTANTS, SEED_CATALOG, new Date("2026-12-09"));
