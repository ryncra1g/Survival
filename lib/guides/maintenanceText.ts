import { DEFAULT_ANSWERS } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { maintenanceItems, type MaintenanceItem } from "@/lib/plan/maintenance";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { computePlan } from "@/lib/rules/engine";

/**
 * The plan's own maintenance intervals (lib/plan/maintenance.ts), read for a house with a portable generator so the
 * generator item is included. The guides quote these tasks and intervals; they never type their own.
 */
const cp = computePlan({ ...DEFAULT_ANSWERS, zip: "11746", homeType: "house", backupPower: "portable_generator" }, DEFAULT_CONSTANTS, SEED_CATALOG, new Date("2026-12-09"));
const items = maintenanceItems({ ...cp, power: { ...cp.power, generatorStatus: "owned_portable" } });

export function maintenanceFor(id: "alarms" | "generator" | "rotate" | "yearly" | "review"): MaintenanceItem {
  const it = items.find((i) => i.id === id);
  if (!it) throw new Error(`no maintenance item ${id}`);
  return it;
}
