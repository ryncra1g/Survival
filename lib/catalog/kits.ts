/**
 * Kits: an old catalog "bundle" that is now several single-product items. Each part is its own catalog item (its own Buy link,
 * price, amount and "I have this"), and the screens show the parts of one kit together as ONE card (components/KitCard.tsx).
 * Membership is by item id, so it needs no database column and works for rows already saved in the catalog.
 *
 * LEGACY_PARTS maps an id that used to be a bundle to every id it became (the first is the id it kept), so what was saved
 * under the old id (owned items, "I have some of it" counts, inventory, check-offs, My list, old /go/ links) still counts.
 */
export interface Kit {
  name: string;
  /** One line on why the group matters; it sits under the group name on the card. */
  why: string;
}

export const KITS: Record<string, Kit> = {
  "quake-safety": { name: "Earthquake home safety", why: "Secure what can fall, and be ready to shut off gas and water." },
  lights: { name: "Lights", why: "Hands-free light for each person, and a lantern for the room you use." },
  "go-bags": { name: "Go-bags", why: "A bag for each adult, and a small one for each older child." },
  "smoke-air": { name: "Clean air for smoke days", why: "Masks for going out and a purifier for the room you stay in." },
  flood: { name: "Flood protection", why: "Keep papers dry and water away from doors." },
  "generator-hookup": { name: "Generator hookup", why: "The safe ways to power the house from a generator." },
  "generator-fuel": { name: "Generator fuel", why: "Approved cans, and stabilizer so stored fuel keeps." },
  "pipe-freeze": { name: "Pipe freeze protection", why: "Help keep exposed pipes and outdoor faucets from freezing." },
  "heat-relief": { name: "Heat relief", why: "Cooling when the power is out in a heat wave." },
  "bulk-food": { name: "Bulk food storage", why: "Everything that goes with a bucket of rice, beans or oats." },
  "leak-repair": { name: "Window and leak repair", why: "Quick repairs for a broken window or a leak." },
  "utility-tools": { name: "Utility tools", why: "A multi-tool, and a wrench for the shutoffs your plan names." },
  "pet-kit": { name: "Pet go-kit", why: "What each pet needs to leave with you." },
  tent: { name: "Tent and tarps", why: "Shelter if you cannot stay in a building." },
  "vehicle-kit": { name: "Vehicle kit", why: "Keeps your car ready for a breakdown or a long trip out." },
  toilet: { name: "Emergency toilet", why: "A toilet that works with no water or sewer." },
  "phone-power": { name: "Phone charging", why: "Keeps a phone charged at home and in the car." },
  bike: { name: "Bike kit", why: "Keeps a bike usable for short trips." },
  sump: { name: "Sump pump backup", why: "Keeps the basement pump running when the power fails." },
};

/** item id → kit id. An item not listed here is a single product and shows as a plain row. */
export const KIT_OF: Record<string, string> = {
  "go-bag": "go-bags", "go-bag-basic": "go-bags", "go-bag-kit": "go-bags", "kids-pack": "go-bags",
  "quake-straps": "quake-safety", "quake-anchors": "quake-safety", "shutoff-wrench": "quake-safety", "seismic-gas-valve": "quake-safety",
  "headlamps": "lights", lanterns: "lights", "lantern-backup": "lights",
  "n95-masks": "smoke-air", "hepa-purifier": "smoke-air",
  "flood-bins": "flood", "flood-barriers": "flood",
  "generator-inlet": "generator-hookup", "panel-interlock": "generator-hookup", "generator-cord": "generator-hookup", "gen-extension-cord": "generator-hookup",
  "fuel-cans": "generator-fuel", "fuel-stabilizer": "generator-fuel",
  "pipe-sleeves": "pipe-freeze", "faucet-covers": "pipe-freeze",
  "battery-fans": "heat-relief", "cooling-towels": "heat-relief",
  "food-buckets": "bulk-food", "gamma-lids": "bulk-food", "mylar-bags": "bulk-food", "oxygen-absorbers": "bulk-food",
  "tape-roll": "leak-repair", "plastic-sheeting": "leak-repair",
  "multitool": "utility-tools", "adjustable-wrench": "utility-tools",
  "pet-bowls": "pet-kit", "pet-leash": "pet-kit", "pet-carrier": "pet-kit",
  "camp-tent": "tent", "tent-tarps": "tent", "tent-paracord": "tent",
  "vehicle-triangles": "vehicle-kit", "traction-boards": "vehicle-kit", "vehicle-atlas": "vehicle-kit", "vehicle-cargo-box": "vehicle-kit", "vehicle-jump-starter": "vehicle-kit", "vehicle-inflator": "vehicle-kit", "vehicle-strap": "vehicle-kit",
  "bucket-toilet": "toilet", "toilet-absorbent": "toilet", "trash-bags": "toilet",
  "charging-cables": "phone-power", "car-charger": "phone-power",
  "bike-repair": "bike", "bike-lights": "bike", "bike-lock": "bike",
  "sump-pump": "sump", "sump-battery": "sump",
};

/** An id that used to be one bundle (now retired) → every id it became. The first is the main part. Never a current id, so expanding is safe to repeat. */
export const LEGACY_PARTS: Record<string, string[]> = {
  "quake-kit": ["quake-straps", "quake-anchors", "shutoff-wrench"],
  "lights": ["headlamps", "lanterns"],
  "smoke-masks": ["n95-masks", "hepa-purifier"],
  "flood-kit": ["flood-bins", "flood-barriers"],
  "inlet-interlock": ["generator-inlet", "panel-interlock"],
  "gen-cord": ["generator-cord", "gen-extension-cord"],
  "gas-cans": ["fuel-cans", "fuel-stabilizer"],
  "pipe-insulation": ["pipe-sleeves", "faucet-covers"],
  "fans-cooling": ["battery-fans", "cooling-towels"],
  "storage-kit": ["food-buckets", "gamma-lids", "mylar-bags", "oxygen-absorbers"],
  "duct-tape": ["tape-roll", "plastic-sheeting"],
  "multi-tool": ["multitool", "adjustable-wrench"],
  "pet-kit": ["pet-bowls", "pet-leash", "pet-carrier"],
  "tent": ["camp-tent", "tent-tarps", "tent-paracord"],
  "vehicle-kit": ["vehicle-triangles", "vehicle-atlas", "vehicle-jump-starter", "vehicle-inflator", "vehicle-strap"],
  "vehicle-kit-premium": ["traction-boards", "vehicle-cargo-box", "vehicle-jump-starter", "vehicle-inflator", "vehicle-strap"],
  "toilet-kit": ["bucket-toilet", "toilet-absorbent"],
  "phone-cables": ["charging-cables", "car-charger"],
  "bike-kit": ["bike-repair", "bike-lights", "bike-lock"],
  "sump-backup": ["sump-pump", "sump-battery"],
};

/** The name a slot's level shows when it differs from its first part's name (Compare options, level chips). */
export const LEVEL_NAME: Record<string, string> = {
  "vehicle-triangles": "Standard vehicle kit",
  "traction-boards": "Recovery and cargo kit",
  "camp-tent": "Tent and tarps",
};

/** A heading above a card's optional rows ("Extra precautions (optional)"); a card without one labels each optional row "Optional: …". */
export const OPTIONAL_HEADING: Record<string, string> = { "quake-safety": "Extra precautions (optional)" };

/** Plain lines under a row, for the plan's dashboard (the shop and plan pages show the item's spec, which says the same). */
export const ROW_NOTES: Record<string, string[]> = { "seismic-gas-valve": ["Installed by a licensed pro.", "Ask your insurer whether it affects your policy."] };

/** Every id the old id stands for (itself when it was never a bundle). */
export const expandLegacy = (id: string): string[] => LEGACY_PARTS[id] ?? [id];

/** A list of owned ids with each old bundle expanded to all its parts, no repeats, order kept. */
export function expandOwned(ids: readonly string[]): string[] {
  return [...new Set(ids.flatMap(expandLegacy))];
}

/** "I have some of it" counts: an old id's count applies to each part it became (a part never has more than it needs). */
export function expandHave(have: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(have)) for (const p of expandLegacy(id)) out[p] = Math.max(out[p] ?? 0, n);
  return out;
}

/** The items of one kit that appear in a list, in the order given; null for a single product. */
export const kitOf = (itemId: string): (Kit & { id: string }) | null => {
  const id = KIT_OF[itemId];
  return id && KITS[id] ? { id, ...KITS[id] } : null;
};

/** Old bundle ids that include this part (so "I have the old bundle" counts for it). Never includes the id itself. */
const PARENTS: Record<string, string[]> = {};
for (const [old, parts] of Object.entries(LEGACY_PARTS)) for (const p of parts) if (p !== old) (PARENTS[p] ||= []).push(old);
export const legacyParents = (id: string): string[] => PARENTS[id] ?? [];

/** The main part of a retired bundle id (the one a step or strip should point to); any other id is returned unchanged. */
export const mainPart = (id: string): string => LEGACY_PARTS[id]?.[0] ?? id;
