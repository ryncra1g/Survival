import { z } from "zod";
import { expandHave, expandOwned } from "@/lib/catalog/kits";

/**
 * Questionnaire answers. Every field is an enum, boolean or bounded number —
 * there is deliberately no free text (smaller privacy + prompt-injection surface).
 * Bump ANSWERS_VERSION and add a migration in `migrateAnswers` when this changes.
 *
 * v2 (owner brief D4, D5, D6): evacuation preference + destination, a shed as a home feature,
 * "other indoor space" and "no suitable storage", and the water-filter type.
 */
export const ANSWERS_VERSION = 2;

export const ScenarioDays = z.union([z.literal(3), z.literal(14), z.literal(30), z.literal(90)]);
export const HeatSource = z.enum(["natural_gas", "oil", "propane", "electric", "wood"]);
export const Cooking = z.enum(["gas", "electric", "induction"]);
/** "hybrid" is a regular hybrid (fuels like a gas car). "phev" is a plug-in hybrid: gas fuel advice plus charging advice. */
export const VehicleFuel = z.enum(["gas", "diesel", "ev", "hybrid", "phev"]);
/** Spaces someone can realistically use for supplies (D5). `limited` and `none` stand alone. */
export const Storage = z.enum(["garage", "basement", "shed", "closets", "other_indoor", "limited", "none"]);
/** Old answer: the budget band. No longer asked (PR 2); old answers still carry it and map to a spending level. */
export const Budget = z.enum(["under_500", "500_1500", "1500_5000", "5000_plus"]);
/** The dashboard's Spending level: sets every gear slot's default level. There is no budget to fit or exceed. */
export const Spending = z.enum(["essential", "standard", "premium"]);
export type Spending = z.infer<typeof Spending>;
export const spendingOf = (a: { spending?: Spending; budget?: z.infer<typeof Budget> }): Spending =>
  a.spending ?? ({ under_500: "essential", "500_1500": "standard", "1500_5000": "standard", "5000_plus": "premium" } as const)[a.budget ?? "500_1500"];
export const PoweredDevice = z.enum(["cpap", "oxygen", "nebulizer", "other"]);
export const ToddlerNeed = z.enum(["diapers", "formula", "milk"]);
export const Skill = z.enum(["first_aid", "camping", "tools"]);
export const BackupPower = z.enum(["none", "portable_generator", "standby_generator", "solar_battery"]);
/** D4 Q1: "During an emergency, what's your preferred approach?" */
export const Approach = z.enum(["stay_home", "family_friends", "another_property", "hotel_shelter", "not_sure"]);
/** D4 Q2: "If your home becomes unsafe or officials order an evacuation, where could you go?" */
export const Destination = z.enum(["friends_family", "second_property", "raw_land", "hotel", "public_shelter", "not_sure"]);
/**
 * PR 6: where you could go, pick all that apply. A public shelter is never a choice: every plan has it as the backup.
 * A hotel is its own place and is never grouped with a shelter. "not_sure" is exclusive.
 */
export const Place = z.enum(["friends_family", "second_property", "hotel", "not_sure"]);
export type Place = z.infer<typeof Place>;
/** No vehicle: how would you get there? */
export const RideWithoutCar = z.enum(["family_friends", "transit", "not_sure"]);
/** Destinations reached by car, so the plan works out the distance and fuel. */
export const DRIVE_DESTINATIONS = ["friends_family", "second_property", "raw_land", "hotel"] as const;
export type DriveDestination = (typeof DRIVE_DESTINATIONS)[number];
/** D6: household filter (gravity or pump, fills containers), personal (straw or bottle), both or none. */
export const WaterFilter = z.enum(["household", "personal", "both", "none"]);

/** À la carte gear slots a person can set to essential / standard / premium. */
export const GEAR_SLOTS = ["water", "generator", "battery-apt", "battery-house", "filter", "two-way", "go-bag", "shelter", "vehicle-kit", "food", "window"] as const;
export const GearLevel = z.enum(["essential", "standard", "premium"]);

export const PetGroup = z.object({
  type: z.enum(["dog", "cat", "other"]),
  count: z.number().int().min(1).max(10),
  size: z.enum(["small", "medium", "large"]),
  specialDiet: z.boolean(),
  medications: z.boolean(),
});

const AnswersObject = z
  .object({
    version: z.literal(ANSWERS_VERSION),
    zip: z.string().regex(/^\d{5}$/, "Enter a 5-digit ZIP code"),
    scenarioDays: ScenarioDays,
    adults: z.number().int().min(1).max(12),
    childrenAges: z.array(z.number().int().min(0).max(17)).max(10),
    elderlyOrMobility: z.boolean(),
    toddlerNeeds: z.array(ToddlerNeed).max(3),
    pets: z.array(PetGroup).max(6),
    hasPrescriptions: z.boolean(),
    poweredDevices: z.array(PoweredDevice).max(4),
    homeType: z.enum(["house", "townhouse", "apartment"]),
    floors: z.number().int().min(1).max(5),
    /** "Your home has…": property features only (D5). */
    hasBasement: z.boolean(),
    hasGarage: z.boolean(),
    hasYard: z.boolean(),
    hasShed: z.boolean(),
    heatSources: z.array(HeatSource).min(1).max(5),
    cooking: Cooking,
    waterSource: z.enum(["municipal", "well"]),
    waterFilter: WaterFilter,
    backupPower: BackupPower,
    vehicleFuels: z.array(VehicleFuel).max(6),
    /**
     * false = the vehicle question hasn't been answered yet (a new questionnaire starts here, nothing preselected);
     * true = "No vehicle". Older saved answers leave it out, and an empty vehicle list there means no vehicle.
     */
    noVehicle: z.boolean().optional(),
    /**
     * The dashboard's "Short on space" switch (PR 5). It replaces the storage question: on = compact water and a 3-day kit
     * first. Answers saved with storage "very limited" or "none" count as on.
     */
    shortOnSpace: z.boolean().optional(),
    /** An optional bike: adds the "Getting around" card (short trips, never the evacuation plan). */
    bike: z.boolean().optional(),
    /** Which spaces they can realistically use (usability), separate from what the home has (presence). */
    storage: z.array(Storage).min(1).max(6),
    approach: Approach,
    /** Places you could go (PR 6). Older answers have only approach and evacuation, which still work. */
    places: z.array(Place).max(3).optional(),
    /** Which of the places you would try first: its distance sets the fuel math. */
    firstPlace: Place.optional(),
    /** With no vehicle: who or what gets you there. */
    rideWithoutCar: RideWithoutCar.optional(),
    /**
     * Raw-land add-on (dashboard): land you own or have the owner's permission to use. Never public land.
     * Both flags are needed; the confirmation is a separate tick.
     */
    rawLand: z.boolean().optional(),
    rawLandPermission: z.boolean().optional(),
    evacuation: z.object({
      destination: Destination,
      distanceMiles: z.number().int().min(1).max(2000).optional(),
    }),
    budget: Budget.default("500_1500"),
    /** Set from the dashboard (Spending level). When absent, the old budget answer decides. */
    spending: Spending.optional(),
    /** Set when an old 3-day plan moved to 2 weeks, so the dashboard can say so once (the household dismisses it). Not copied into new questionnaires. */
    horizonMoved: z.literal(true).optional(),
    skills: z.array(Skill).max(3),
    /** À la carte overrides, e.g. { generator: "premium", water: "essential" }. Optional. */
    gearChoices: z.partialRecord(z.enum(GEAR_SLOTS), GearLevel).optional(),
    /** Catalog items the household already owns (the dashboard's "I have this"). The plan never offers them again. */
    ownedItems: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).max(200).optional(),
    /**
     * "I have some of it": how many units of a gear line the household already has (a count of the item's own unit),
     * and "food" = days of food. The need never changes; only the amount to buy drops (buy = need - have, never below 0).
     */
    haveAmounts: z.record(z.string().regex(/^[a-z0-9-]{1,40}$/), z.number().int().min(0).max(10_000)).refine((o) => Object.keys(o).length <= 200, "Too many items").optional(),
  })
  .superRefine((a, ctx) => {
    if (isDrive(a.evacuation.destination) && !a.evacuation.distanceMiles) {
      ctx.addIssue({ code: "custom", path: ["evacuation"], message: "Pick about how far away it is" });
    }
    if (a.storage.length > 1 && a.storage.some((s) => s === "limited" || s === "none")) {
      ctx.addIssue({ code: "custom", path: ["storage"], message: "\"Very limited space\" and \"No suitable storage\" can't be combined with other spaces" });
    }
  });

/** Every parse migrates older saved answers first, so v1 plans, drafts and fixtures keep working. */
export const AnswersSchema = z.preprocess((raw) => normalizeEvac(normalizePresence(expandLegacyItems(migrateAnswers(raw)))), AnswersObject);

/**
 * An id that used to be one bundle is now several single-product items (lib/catalog/kits.ts). Saved answers that name the old id
 * count for every part it became: owned items expand to all parts, and "I have some of it" counts apply to each part. Idempotent.
 */
function expandLegacyItems(raw: unknown): unknown {
  if (!isObj(raw)) return raw;
  const out: Obj = { ...raw };
  if (Array.isArray(raw.ownedItems)) out.ownedItems = expandOwned(raw.ownedItems.filter((x): x is string => typeof x === "string"));
  if (isObj(raw.haveAmounts)) out.haveAmounts = expandHave(Object.fromEntries(Object.entries(raw.haveAmounts).filter(([, v]) => typeof v === "number")) as Record<string, number>);
  return out;
}

export type Answers = z.infer<typeof AnswersObject>;
export type PetGroupT = z.infer<typeof PetGroup>;

export const isDrive = (d: string | undefined): d is DriveDestination => !!d && (DRIVE_DESTINATIONS as readonly string[]).includes(d);

/**
 * UX-5 (owner decision): when the preferred approach is already a place, the destination question is pre-filled
 * with it and only the distance is asked. Each place offers one alternative of the same kind (land with no
 * buildings; a public shelter), so every destination stays reachable. "Stay home" and "Not sure" ask the full question.
 */
export const APPROACH_PLACE: Partial<Record<z.infer<typeof Approach>, { main: z.infer<typeof Destination>; alt?: z.infer<typeof Destination> }>> = {
  family_friends: { main: "friends_family" },
  another_property: { main: "second_property", alt: "raw_land" },
  hotel_shelter: { main: "hotel", alt: "public_shelter" },
};
/** The destination that matches an approach (keeps the current one when it already fits). */
export function destinationForApproach(approach: z.infer<typeof Approach>, current: z.infer<typeof Destination>): z.infer<typeof Destination> | null {
  const p = APPROACH_PLACE[approach];
  if (!p) return null;
  return current === p.main || current === p.alt ? current : p.main;
}

/** Partial answers saved while the user is mid-questionnaire (autosave). */
export const DraftAnswersSchema = z.record(z.string(), z.unknown());

export const DEFAULT_ANSWERS: Answers = {
  version: ANSWERS_VERSION,
  zip: "",
  scenarioDays: 14,
  adults: 2,
  childrenAges: [],
  elderlyOrMobility: false,
  toddlerNeeds: [],
  pets: [],
  hasPrescriptions: false,
  poweredDevices: [],
  homeType: "house",
  floors: 2,
  hasBasement: false,
  hasGarage: false,
  hasYard: false,
  hasShed: false,
  heatSources: ["natural_gas"],
  cooking: "gas",
  waterSource: "municipal",
  waterFilter: "none",
  backupPower: "none",
  vehicleFuels: ["gas"],
  storage: ["closets"],
  approach: "stay_home",
  evacuation: { destination: "not_sure" },
  budget: "500_1500",
  skills: [],
};

/**
 * The starting answers for a NEW questionnaire: the defaults above, at the Essential spending level (approved: new plans
 * start at Essential and the household raises it on the dashboard). Saved answers are never touched: an old plan keeps the
 * level its budget answer maps to.
 */
/** Short on space: the switch, or an old storage answer of "very limited" or "none". */
export const isShortOnSpace = (a: Pick<Answers, "storage" | "shortOnSpace">) => !!a.shortOnSpace || a.storage.includes("limited") || a.storage.includes("none");
/** Spaces a household can use, from what the home has (the storage question is gone): closets, plus basement, garage and shed. */
export const deriveStorage = (a: Pick<Answers, "hasBasement" | "hasGarage" | "hasShed">): Answers["storage"] => [
  "closets",
  ...(a.hasBasement ? (["basement"] as const) : []),
  ...(a.hasGarage ? (["garage"] as const) : []),
  ...(a.hasShed ? (["shed"] as const) : []),
];
export const NEW_ANSWERS: Answers = { ...DEFAULT_ANSWERS, spending: "essential", vehicleFuels: [], noVehicle: false };

/** Has the vehicle question been answered? A count above zero, or "No vehicle". Older answers (no flag) count as answered. */
export const vehiclesAnswered = (a: Pick<Answers, "vehicleFuels" | "noVehicle">) => a.vehicleFuels.length > 0 || a.noVehicle !== false;
/** The vehicle list as counts per fuel type, in a fixed order. */
export const VEHICLE_ORDER = ["gas", "diesel", "hybrid", "phev", "ev"] as const;
export const vehicleCounts = (fuels: readonly string[]) => Object.fromEntries(VEHICLE_ORDER.map((f) => [f, fuels.filter((x) => x === f).length])) as Record<(typeof VEHICLE_ORDER)[number], number>;
export const fuelsFromCounts = (counts: Record<string, number>) => VEHICLE_ORDER.flatMap((f) => Array<(typeof VEHICLE_ORDER)[number]>(Math.max(0, counts[f] ?? 0)).fill(f));

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * v1 → v2. Idempotent; leaves anything it doesn't recognise alone (validation reports it).
 * - evacuation {mode: shelter_only} → approach stay_home, destination not_sure
 * - evacuation {mode: fallback, locationType} → that destination; approach family_friends or another_property
 * - hasFiltration true/false → waterFilter household/none
 * - storage "shed" → also hasShed (a shed they use is a shed they have)
 */
export function migrateAnswers(raw: unknown): unknown {
  if (!isObj(raw)) return raw;
  if (raw.version === ANSWERS_VERSION) return raw;
  const a: Obj = { ...raw };
  const ev = a.evacuation;
  if (isObj(ev) && "mode" in ev) {
    if (ev.mode === "fallback" && typeof ev.locationType === "string") {
      a.evacuation = { destination: ev.locationType, ...(typeof ev.distanceMiles === "number" ? { distanceMiles: ev.distanceMiles } : {}) };
      a.approach ??= ev.locationType === "friends_family" ? "family_friends" : "another_property";
    } else {
      a.evacuation = { destination: "not_sure" };
      a.approach ??= "stay_home";
    }
  }
  if ("hasFiltration" in a) {
    if (!("waterFilter" in a)) a.waterFilter = a.hasFiltration ? "household" : "none";
    delete a.hasFiltration;
  }
  a.hasShed ??= Array.isArray(a.storage) && a.storage.includes("shed");
  a.approach ??= "stay_home";
  if (!isObj(a.evacuation)) a.evacuation = { destination: "not_sure" };
  if (raw.version === 1 || raw.version === undefined) a.version = ANSWERS_VERSION;
  return a;
}

const APPROACH_FOR_PLACE: Record<Place, z.infer<typeof Approach>> = { friends_family: "family_friends", second_property: "another_property", hotel: "hotel_shelter", not_sure: "not_sure" };
/** The place you would try first: the one you picked as first, else the first one you picked. */
export const firstPlaceOf = (a: { places?: Place[]; firstPlace?: Place }): Place | undefined => (a.firstPlace && a.places?.includes(a.firstPlace) ? a.firstPlace : a.places?.[0]);
/**
 * PR 6: the places you could go set the older fields the rules read (approach, destination, distance), so the first
 * choice drives the fuel math and older code keeps working. Answers with no places are left alone. Idempotent.
 */
export function syncEvac<T extends { places?: Place[]; firstPlace?: Place; approach: z.infer<typeof Approach>; evacuation: { destination: z.infer<typeof Destination>; distanceMiles?: number } }>(a: T): T {
  const first = firstPlaceOf(a);
  if (!first) return a;
  const drive = isDrive(first);
  return { ...a, firstPlace: first, approach: APPROACH_FOR_PLACE[first], evacuation: drive ? { destination: first, ...(a.evacuation.distanceMiles ? { distanceMiles: a.evacuation.distanceMiles } : {}) } : { destination: "not_sure" } };
}
function normalizeEvac(raw: unknown): unknown {
  if (!isObj(raw) || !Array.isArray(raw.places) || !raw.places.length || !isObj(raw.evacuation)) return raw;
  return syncEvac(raw as unknown as Parameters<typeof syncEvac>[0]);
}
/**
 * Raw land counts only after the household confirms it is theirs or they have permission to use it (both flags). An older
 * "raw land" answer is NOT permission: it only shows the add-on, unticked, until they confirm.
 */
export const usesRawLand = (a: Pick<Answers, "rawLand" | "rawLandPermission">) => a.rawLand === true && a.rawLandPermission === true;
/** An older answer that said "raw land" and has not been confirmed yet. */
export const rawLandUnconfirmed = (a: Pick<Answers, "rawLand" | "rawLandPermission" | "evacuation">) => a.evacuation.destination === "raw_land" && !usesRawLand(a);

/** Presence follows usability: someone who can store supplies in their garage has a garage (D5). */
function normalizePresence(raw: unknown): unknown {
  if (!isObj(raw) || !Array.isArray(raw.storage)) return raw;
  const s = raw.storage as string[];
  return {
    ...raw,
    hasGarage: raw.hasGarage || s.includes("garage"),
    hasBasement: raw.hasBasement || s.includes("basement"),
    hasShed: raw.hasShed || s.includes("shed"),
  };
}

/** Storage spaces to offer, given what the home has (D5): only spaces they have, plus indoor options. */
export function storageOptions(a: Pick<Answers, "hasGarage" | "hasBasement" | "hasShed">): z.infer<typeof Storage>[] {
  return [
    ...(a.hasGarage ? (["garage"] as const) : []),
    ...(a.hasBasement ? (["basement"] as const) : []),
    ...(a.hasShed ? (["shed"] as const) : []),
    "closets",
    "other_indoor",
    "limited",
    "none",
  ];
}

export const LABELS = {
  scenarioDays: { 3: "3 days", 14: "2 weeks", 30: "30 days", 90: "90 days" } as Record<number, string>,
  heat: {
    natural_gas: "Natural gas",
    oil: "Heating oil",
    propane: "Propane",
    electric: "Electric / heat pump",
    wood: "Wood",
  } as Record<string, string>,
  cooking: { gas: "Gas", electric: "Electric", induction: "Induction" } as Record<string, string>,
  backupPower: {
    none: "None",
    portable_generator: "Portable generator",
    standby_generator: "Standby generator",
    solar_battery: "Solar / battery",
  } as Record<string, string>,
  budget: {
    under_500: "Under $500",
    "500_1500": "$500–1,500",
    "1500_5000": "$1,500–5,000",
    "5000_plus": "$5,000+",
  } as Record<string, string>,
  spending: { essential: "Essential", standard: "Standard", premium: "Premium" } as Record<string, string>,
  fuel: { gas: "Gasoline", diesel: "Diesel", ev: "Electric (EV)", hybrid: "Hybrid", phev: "Plug-in hybrid" } as Record<string, string>,
  /** Destination labels (D4 Q2). Kept under `fallback` for older callers. */
  fallback: {
    friends_family: "Friends/family",
    second_property: "Second property",
    raw_land: "Raw land",
    hotel: "Hotel or motel",
    public_shelter: "Public shelter",
    not_sure: "Not sure yet",
  } as Record<string, string>,
  approach: {
    stay_home: "Stay home when it's safe",
    family_friends: "Family or friends",
    another_property: "Another property",
    hotel_shelter: "Hotel or motel",
    not_sure: "Not sure yet",
  } as Record<string, string>,
  storage: {
    garage: "Garage",
    basement: "Basement / lower level",
    shed: "Shed",
    closets: "Closets",
    other_indoor: "Other indoor space",
    limited: "Very limited space",
    none: "No suitable storage",
  } as Record<string, string>,
  waterFilter: {
    household: "Household filter",
    personal: "Personal filter",
    both: "Both",
    none: "None",
  } as Record<string, string>,
  home: { house: "House", townhouse: "Townhouse", apartment: "Apartment" } as Record<string, string>,
  device: { cpap: "CPAP/BiPAP", oxygen: "Oxygen concentrator", nebulizer: "Nebulizer", other: "Other powered device" } as Record<
    string,
    string
  >,
};

/** A household filter (not a straw or bottle) is what makes more water for everyone (D6). */
export const hasHouseholdFilter = (a: Pick<Answers, "waterFilter">) => a.waterFilter === "household" || a.waterFilter === "both";
export const hasPersonalFilter = (a: Pick<Answers, "waterFilter">) => a.waterFilter === "personal" || a.waterFilter === "both";

/**
 * Apply one à la carte choice. "mix" (food only, D7) clears the food choice so the recommended mix
 * from the household's answers applies again.
 */
export function withGearChoice(a: Answers, group: (typeof GEAR_SLOTS)[number], level: z.infer<typeof GearLevel> | "mix"): Answers {
  const next = { ...(a.gearChoices ?? {}) };
  if (level === "mix") delete next[group];
  else next[group] = level;
  return { ...a, gearChoices: next };
}
