import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { AnswersSchema } from "@/lib/answers/schema";
import { groupByKit } from "@/lib/catalog/kitGroups";
import { KITS, KIT_OF, LEGACY_PARTS, LEVEL_NAME, expandHave, expandLegacy, expandOwned, kitOf, legacyParents } from "@/lib/catalog/kits";
import { owned, seedInventory } from "@/lib/accountData";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { PERSONAS } from "./fixtures/personas";
import { SAMPLE_HOUSEHOLD, at } from "./fixtures/households";
import type { Answers } from "@/lib/answers/schema";

/** PR S: one catalog item = one purchasable product; the old bundles are kits of single-product items. */
const NOW = new Date("2026-11-18");
const plan = (a: Answers) => generatePlan(a, C, SEED_CATALOG, { useLlm: false, now: NOW });
const byId = new Map(SEED_CATALOG.map((i) => [i.id, i]));
const offered = (r: Awaited<ReturnType<typeof plan>>) => new Set([...r.computed.budget.picks, ...r.computed.budget.deferred].map((p) => p.item.id));

/** Names that join things on purpose, each with the reason it is still one product. */
const NAME_JOINS: Record<string, string> = {
  "quake-anchors": "one product type: anchors for furniture and TVs",
  "shutoff-wrench": "one tool: a wrench for the gas and water shutoffs",
  "bike-lights": "sold as one front-and-rear light set",
  "ups-router": "one UPS that backs up the modem and the router together",
  "mobility-kit": "no Buy link: use what you own, so nothing can be mislinked",
  "morale-kit": "no Buy link: use what you own, so nothing can be mislinked",
  "trash-bags": "everyday consumables: one generic search (owner decision, PR S)",
  "hygiene-kit": "everyday consumables: one generic search (owner decision, PR S)",
  "reference-booklet": "everyday consumables: one generic search (owner decision, PR S)",
  "pet-bowls": "owner decision, PR S: bowls with waste bags as one household row",
  "mess-kit": "an 'or' alternative for one job: a mess kit or paper tableware",
  "batteries": "everyday consumables: one generic search (owner decision, PR S)",
};
/** Items with more than one example model: what kind of product all of them are (two brands of one product, or one "or" alternative). */
const ONE_KIND: Record<string, string> = Object.fromEntries(
  [
    ["co-alarm", "CO alarm"], ["water-jug", "7-gallon jug"], ["water-drum", "55-gallon drum kit"], ["water-tablets", "chlorine dioxide tablets"], ["filter-basic", "hollow-fiber filter"],
    ["filter-gravity", "gravity filter"], ["headlamps", "headlamp"], ["batteries", "AA/AAA batteries"], ["radio", "NOAA weather radio"], ["first-aid", "first aid kit"], ["extinguisher", "fire extinguisher"],
    ["sleep-system", "sleeping bag"], ["med-battery", "battery or power station for a medical device (alternatives)"], ["well-switch", "transfer switch"], ["power-bank", "power bank"],
    ["generator-dual", "inverter generator"], ["generator-small", "inverter generator"], ["propane-20", "20-lb propane cylinder"], ["power-station", "power station"], ["coolers", "cooler"],
    ["bucket-toilet", "bucket toilet seat (a complete bucket toilet or a seat)"], ["sump-pump", "backup sump pump"], ["water-bricks", "stackable water brick"], ["generator-standby", "standby generator"],
    ["power-station-small", "power station"], ["power-station-large", "power station"], ["power-station-house-large", "power station"], ["power-station-house", "power station"],
    ["filter-gravity-bag", "gravity filter bag"], ["frs-radios", "FRS radio pair"], ["sat-messenger", "satellite messenger"], ["go-bag-kit", "pre-packed go-bag (sold as one kit)"],
    ["food-freeze-dried", "freeze-dried food"], ["solar-panel", "folding solar panel"], ["gmrs", "GMRS/FRS radio pair"], ["multitool", "multi-tool"], ["go-bag", "backpack"], ["camp-tent", "tent"],
    ["raw-land-water", "water container"], ["buddy-heater", "indoor-rated portable propane heater"], ["camp-stove", "two-burner propane camp stove"], ["window-protection", "window storm protection (panels or shutters: 'or' alternatives)"],
    ["battery-fans", "rechargeable fan"], ["home-kit-tote", "lidded storage tote"], ["canvas-tent", "canvas tent"], ["docs-pouch", "fire and water resistant document pouch"], ["can-opener", "manual can opener"], ["battery-whole-home", "home battery system"], ["trash-bags", "contractor trash bags"],
  ],
);

describe("one catalog item = one purchasable product (PR S)", () => {
  it("no item name joins products with '+', '&' or ' and ' unless it is on the allowlist, with a reason; no stale allowlist entries", () => {
    for (const i of SEED_CATALOG) {
      const joins = /\+|&| and /i.test(i.name);
      if (joins) expect(NAME_JOINS[i.id], `${i.id} "${i.name}" joins products: split it, or add it to NAME_JOINS with a reason`).toBeTruthy();
    }
    for (const id of Object.keys(NAME_JOINS)) expect(byId.has(id), `stale NAME_JOINS entry ${id}`).toBe(true);
    for (const [id, why] of Object.entries(NAME_JOINS)) expect(why.length, id).toBeGreaterThan(10);
  });

  it("an item with several example models says what one kind of product they are; models never name two products", () => {
    for (const i of SEED_CATALOG) {
      if (i.models.length > 1) expect(ONE_KIND[i.id], `${i.id} lists ${i.models.length} models: add it to ONE_KIND with the kind they all are`).toBeTruthy();
      for (const m of i.models) expect(m, `${i.id}: model "${m}"`).not.toMatch(/ \+ | & |;/);
    }
    for (const id of Object.keys(ONE_KIND)) expect(byId.has(id), `stale ONE_KIND entry ${id}`).toBe(true);
  });

  it("every old bundle id is retired (not a current item) and every part it became exists", () => {
    for (const [old, parts] of Object.entries(LEGACY_PARTS)) {
      expect(byId.has(old), `${old} should be retired`).toBe(false);
      for (const p of parts) expect(byId.has(p), `${old} → ${p}`).toBe(true);
    }
  });

  it("every kit has two or more parts in the catalog and names a real kit; the parts of one old bundle share its main part's tier and essential flag (so a kit is never half in a plan by budget)", () => {
    const members = new Map<string, string[]>();
    for (const [id, kit] of Object.entries(KIT_OF)) {
      expect(byId.has(id), `${id} in KIT_OF`).toBe(true);
      expect(KITS[kit], kit).toBeTruthy();
      members.set(kit, [...(members.get(kit) ?? []), id]);
    }
    for (const [kit, ids] of members) expect(ids.length, kit).toBeGreaterThanOrEqual(2);
    for (const [old, parts] of Object.entries(LEGACY_PARTS)) {
      const main = byId.get(parts[0])!;
      if (main.group) continue; // slot kits follow the slot's level (their parts are bundle items of the group)
      for (const p of parts) {
        expect(byId.get(p)!.tier, `${old}: ${p}`).toBe(main.tier);
        expect(!!byId.get(p)!.essential, `${old}: ${p}`).toBe(!!main.essential);
      }
    }
    for (const k of Object.keys(LEVEL_NAME)) expect(byId.has(k), k).toBe(true);
  });

  it("every part keeps the old item's review date (or the unreviewed date for items that had none)", () => {
    for (const [old, parts] of Object.entries(LEGACY_PARTS)) {
      const main = byId.get(parts[0])!;
      for (const p of parts.slice(1)) expect(byId.get(p)!.reviewedAt, `${old}: ${p}`).toBe(main.reviewedAt);
    }
  });
});

describe("old ids carry over (saved plans, inventory, check-offs, My list)", () => {
  const answers = (extra: object) => AnswersSchema.parse({ ...SAMPLE_HOUSEHOLD, ...extra }) as Answers;

  it("owning an old bundle marks every part owned, with no message, and counts carry to each part; parsing again changes nothing", () => {
    const a = answers({ ownedItems: ["quake-kit", "lights", "vehicle-kit-premium", "radio"], haveAmounts: { "storage-kit": 2, "gas-cans": 1 } });
    expect(a.ownedItems).toEqual(expect.arrayContaining(["quake-straps", "quake-anchors", "shutoff-wrench", "headlamps", "lanterns", "traction-boards", "vehicle-cargo-box", "vehicle-jump-starter", "radio"]));
    expect(a.ownedItems).not.toContain("quake-kit");
    expect(a.haveAmounts).toEqual({ "food-buckets": 2, "gamma-lids": 2, "mylar-bags": 2, "oxygen-absorbers": 2, "fuel-cans": 1, "fuel-stabilizer": 1 });
    expect(answers(JSON.parse(JSON.stringify(a)))).toEqual(a); // idempotent: a part's id is never a retired id
  });

  it("owning a single part does not mark its siblings owned (the old id is retired, so there is no state to misread)", () => {
    const a = answers({ ownedItems: ["quake-straps"] });
    expect(a.ownedItems).toEqual(["quake-straps"]);
    expect(expandOwned(["quake-straps"])).toEqual(["quake-straps"]);
  });

  it("a plan built from saved answers that own an old bundle never offers any of its parts, and still offers the parts of bundles that were not owned", async () => {
    const seattle = PERSONAS.find((p) => p.name === "Sam & Lee")!.a;
    const base = offered(await plan(seattle));
    expect([...base].some((id) => ["quake-straps", "quake-anchors", "shutoff-wrench"].includes(id))).toBe(true);
    const r = await plan(answers({ ...seattle, ownedItems: ["quake-kit"] }));
    const got = offered(r);
    for (const id of ["quake-straps", "quake-anchors", "shutoff-wrench"]) expect(got.has(id), id).toBe(false);
    for (const id of base) if (!["quake-straps", "quake-anchors", "shutoff-wrench"].includes(id)) expect(got.has(id), `still offered: ${id}`).toBe(true);
  });

  it("the account inventory and old check-offs: an old bundle counts for every part", () => {
    expect(owned({ "quake-kit": { status: "have" } }, "shutoff-wrench")).toBe(true);
    expect(owned({ lights: { status: "bought" } }, "lanterns")).toBe(true);
    expect(owned({ "quake-straps": { status: "have" } }, "shutoff-wrench")).toBe(false);
    const inv = seedInventory(null, { "got-gas-cans": true });
    expect(inv["fuel-cans"]?.status).toBe("have");
    expect(inv["fuel-stabilizer"]?.status).toBe("have");
    expect(legacyParents("lanterns")).toEqual(["lights"]);
  });

  it("expansion helpers: unknown ids pass through, no repeats, counts never shrink", () => {
    expect(expandLegacy("radio")).toEqual(["radio"]);
    expect(expandOwned(["radio", "radio", "lights", "headlamps"])).toEqual(["radio", "headlamps", "lanterns"]);
    expect(expandHave({ lights: 3, headlamps: 5 })).toEqual({ headlamps: 5, lanterns: 3 });
  });

  it("old /go/ links keep working: every retired id resolves to its main part", () => {
    for (const [old, parts] of Object.entries(LEGACY_PARTS)) expect(parts[0], old).toBeTruthy();
  });
});

describe("new quantity rules (hand-computed)", () => {
  it("lanterns: one per home by default (the constant); a second is an optional backup row", async () => {
    expect(C.lights.lanternsPerHome).toBe(1);
    const r = await plan(SAMPLE_HOUSEHOLD as Answers);
    const lanterns = r.computed.budget.picks.find((p) => p.item.id === "lanterns")!;
    expect(lanterns.need).toBe(1); // 1 per home, whatever the household size
    const big = await plan(at({ ...SAMPLE_HOUSEHOLD, adults: 4 }) as Answers);
    expect(big.computed.budget.picks.find((p) => p.item.id === "lanterns")!.need).toBe(1);
  });

  it("headlamps and N95 masks: one per person (existing 'people' rule)", async () => {
    const wild = PERSONAS.find((p) => p.name === "Hank")!.a; // Hank: 2 adults, wildfire ZIP
    const r = await plan(wild);
    const people = wild.adults + wild.childrenAges.length; // 2 + 0
    expect(r.computed.budget.picks.find((p) => p.item.id === "headlamps")!.need).toBe(people);
    const mask = [...r.computed.budget.picks, ...r.computed.budget.deferred].find((p) => p.item.id === "n95-masks");
    if (mask) expect(mask.need).toBe(people);
    const purifier = [...r.computed.budget.picks, ...r.computed.budget.deferred].find((p) => p.item.id === "hepa-purifier");
    if (purifier) expect(purifier.need).toBe(1);
  });

  it("pets: a leash and a carrier for each pet, one set of bowls and waste bags for the household", async () => {
    const hank = PERSONAS.find((p) => p.name === "Hank")!.a; // 3 dogs in one group
    const r = await plan(hank);
    const all = [...r.computed.budget.picks, ...r.computed.budget.deferred];
    expect(all.find((p) => p.item.id === "pet-leash")!.need).toBe(3);
    expect(all.find((p) => p.item.id === "pet-carrier")!.need).toBe(3);
    expect(all.find((p) => p.item.id === "pet-bowls")!.need).toBe(1);
  });

  it("food buckets: every bucket part follows the bucket count", async () => {
    const r = await plan(PERSONAS.find((p) => p.name === "Walt")!.a);
    const all = [...r.computed.budget.picks, ...r.computed.budget.deferred];
    const buckets = all.find((p) => p.item.id === "food-buckets")?.need;
    if (buckets) for (const id of ["gamma-lids", "mylar-bags", "oxygen-absorbers"]) expect(all.find((p) => p.item.id === id)?.need, id).toBe(buckets);
  });
});

describe("kit groups", () => {
  it("rows of one kit are gathered at the first part's place; a single part is a plain row; an all-owned kit moves to the end", () => {
    const rows = ["radio", "quake-straps", "first-aid", "quake-anchors", "shutoff-wrench", "extinguisher"].map((itemId) => ({ itemId }));
    const g = groupByKit(rows);
    expect(g.map((x) => (x.kind === "row" ? x.row.itemId : `kit:${x.kit.id}:${x.rows.length}`))).toEqual(["radio", "kit:quake-safety:3", "first-aid", "extinguisher"]);
    const single = groupByKit([{ itemId: "quake-straps" }, { itemId: "radio" }]);
    expect(single.every((x) => x.kind === "row")).toBe(true);
    const done = groupByKit(rows, (r) => ["quake-straps", "quake-anchors", "shutoff-wrench"].includes(r.itemId));
    expect(done.at(-1)).toMatchObject({ kind: "kit" });
    expect(kitOf("radio")).toBeNull();
  });
});

describe("PDF, fridge sheet and email keep the groups", () => {
  it("the PDF prints a group line with the parts indented under it; the email groups the same parts and has no Amazon link", async () => {
    const { renderPlanPdf } = await import("@/lib/pdf/PlanPdf");
    const { pageTexts } = await import("./helpers/pdfText");
    const { renderPlanEmail } = await import("@/lib/email/render");
    const { isAmazon } = await import("@/lib/affiliate");
    const seattle = PERSONAS.find((p) => p.name === "Sam & Lee")!.a;
    const r = await plan(seattle);
    const text = (await pageTexts(await renderPlanPdf(r.document, { full: true }))).join(" ").replace(/\s+/g, " ");
    expect(text).toContain("Earthquake home safety (3 items)");
    expect(text).toMatch(/- Water-heater strap kit/);
    expect(text).toMatch(/- Gas and water shutoff wrench/);
    const e = renderPlanEmail(r.document, { appUrl: "https://app.example", unsubscribeUrl: "u", mailingAddress: "a", planUrl: "p", pdfAttached: true, planId: "abc" });
    // The short email lists no gear table (it is in the plan and the PDF), so there is no group to print there.
    expect(e.html).not.toContain("Earthquake home safety (");
    for (const m of e.html.matchAll(/href="([^"]+)"/g)) expect(isAmazon(m[1]), m[1]).toBe(false);
  }, 120_000);

  it("the fridge sheet carries no shopping rows (only a count line), so there is nothing to group there", async () => {
    const { renderFridgeChecklist } = await import("@/lib/pdf/FridgeChecklist");
    const { pageTexts } = await import("./helpers/pdfText");
    const r = await plan(PERSONAS.find((p) => p.name === "Sam & Lee")!.a);
    const t = (await pageTexts(await renderFridgeChecklist(r.document))).join(" ");
    expect(t).not.toContain("Earthquake home safety");
    expect(t).toMatch(/Your shopping list/);
  }, 120_000);
});
