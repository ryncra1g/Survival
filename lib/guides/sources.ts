import { HOWTO, READY_ALERTS, type OfficialLink } from "@/lib/zip/resources";

/**
 * Official pages the guides cite. The links the plan already uses come from lib/zip/resources.ts (HOWTO, READY_ALERTS).
 * These are extra Ready.gov and Red Cross pages, opened on 2026-12-09 (HTTP 200). They are listed here and not in
 * resources.ts so the plan's own link list (and docs/PATHWAY_MAP.md) stay as they were.
 */
export const READY_WATER: OfficialLink = { label: "Water (Ready.gov)", url: "https://www.ready.gov/water" };
export const READY_FOOD: OfficialLink = { label: "Food (Ready.gov)", url: "https://www.ready.gov/food" };
export const RED_CROSS_KIT: OfficialLink = { label: "Survival kit supplies (American Red Cross)", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies/survival-kit-supplies.html" };

export { HOWTO, READY_ALERTS };
