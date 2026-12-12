import "server-only";
import type { Level } from "@/lib/catalog/types";
import { loadConstants } from "@/lib/server/config";
import { isDemo } from "@/lib/server/env";
import { store } from "@/lib/server/store";
import type { Need } from "./needs";
import { buildShop } from "./view";

/** The live catalog and rule constants, then the shop view. Production shows only items marked reviewed in /admin; the demo shows all. */
export async function loadShop(need: Need, level: Level) {
  const [catalog, { constants }] = await Promise.all([store.listCatalog(), loadConstants()]);
  return buildShop(need, catalog, { level, demo: isDemo, today: new Date().toISOString().slice(0, 10), constants });
}
