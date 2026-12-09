import { maintenanceItems, type MaintenanceItem } from "@/lib/plan/maintenance";
import { EXAMPLE_CP } from "./exampleCp";

/**
 * The plan's own maintenance intervals (lib/plan/maintenance.ts), read for a house with a portable generator so the
 * generator item is included. The guides quote these tasks and intervals; they never type their own.
 */
const items = maintenanceItems({ ...EXAMPLE_CP, power: { ...EXAMPLE_CP.power, generatorStatus: "owned_portable" } });

export function maintenanceFor(id: "alarms" | "generator" | "rotate" | "yearly" | "review"): MaintenanceItem {
  const it = items.find((i) => i.id === id);
  if (!it) throw new Error(`no maintenance item ${id}`);
  return it;
}
