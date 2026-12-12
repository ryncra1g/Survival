import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanView } from "@/components/PlanView";
import type { Answers } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { catIn, catOut } from "@/lib/catalog/db";
import { horizonStage, STAGES, stageRank, type CatalogItem } from "@/lib/catalog/types";
import { itemStage } from "@/lib/catalog/stage";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { TEST_NOW } from "./helpers/build";
import { documentStrings } from "@/lib/safety/linter";
import { PERSONAS } from "./fixtures/personas";
import { SOLO, LARGEST } from "./fixtures/largest";
import { SAMPLE_HOUSEHOLD } from "./fixtures/households";
import { buildPlan } from "./helpers/build";

/**
 * Gear stage tags (owner decision): each catalog item has the first list it appears in (3 days, 2 weeks, Go further); a list
 * includes everything from the shorter lists, and no item appears before its stage. These are product decisions, not safety
 * claims (docs/BUILD_LOG.md). Safety text travels with its item; owned items keep their safety text in every stage.
 */
const households: [string, Answers][] = [...PERSONAS.map((p) => [p.name, p.a as Answers] as [string, Answers]), ["sample", SAMPLE_HOUSEHOLD], ["solo", SOLO], ["largest", LARGEST]];
const HORIZONS = [3, 14, 30, 90] as const;
const stageOf = new Map(SEED_CATALOG.map((i) => [i.id, i.stage]));
const listFor = async (a: Answers, days: number) => {
  const { computed } = await buildPlan({ ...a, scenarioDays: days });
  return [...computed.budget.picks, ...computed.budget.deferred].map((p) => p.item);
};
const bought = async (a: Answers, days: number) => (await buildPlan({ ...a, scenarioDays: days })).computed.budget.picks.map((p) => p.item.id);

describe("catalog stage tags", () => {
  it("every item has a stage, and the tags are the owner's decisions", () => {
    for (const i of SEED_CATALOG) expect(STAGES, i.id).toContain(i.stage);
    const at = (s: string) => SEED_CATALOG.filter((i) => i.stage === s).map((i) => i.id);
    // needed from day 1, whatever the length
    for (const id of ["co-alarm", "water-jug", "water-bricks", "headlamps", "radio", "first-aid", "power-bank", "bucket-toilet", "med-battery", "flood-bins", "go-bag", "buddy-heater", "sleep-system", "window-plywood", "food-freeze-dried", "food-buckets"]) expect(stageOf.get(id), id).toBe("d3");
    // bigger gear for outages of up to 2 weeks
    for (const id of ["generator-small", "generator-dual", "generator-cord", "fuel-cans", "generator-inlet", "firewood", "water-drum", "power-station", "power-station-house", "window-protection", "sump-pump", "camp-stove", "coolers", "gmrs"]) expect(stageOf.get(id), id).toBe("w2");
    // Go further only (the satellite messenger moved here, owner decision)
    for (const id of ["sat-messenger", "generator-standby", "solar-panel", "power-station-large", "power-station-house-large", "canvas-tent", "raw-land-cabin"]) expect(stageOf.get(id), id).toBe("far");
    expect(at("d3").length + at("w2").length + at("far").length).toBe(SEED_CATALOG.length);
  });

  it("the stage tag is stored in the item's tags (no database column) and comes back unchanged", () => {
    for (const i of SEED_CATALOG) {
      const row = catIn(i);
      expect(row.tags.filter((t) => t.startsWith("stage:")), i.id).toEqual([`stage:${i.stage}`]);
      expect(catOut(row), i.id).toStrictEqual(i);
      expect(catOut(row).tags.some((t) => t.startsWith("stage:")), i.id).toBe(false);
    }
  });

  it("horizons map to lists: 3 days, 2 weeks, Go further", () => {
    expect([3, 14, 30, 90].map(horizonStage)).toEqual(["d3", "w2", "far", "far"]);
  });
});

describe("the lists", () => {
  it("no item appears before its tagged stage, in any household at any horizon (owned-generator accessories excepted)", async () => {
    for (const [name, a] of households) {
      for (const days of HORIZONS) {
        const owns = a.backupPower === "portable_generator";
        for (const it of await listFor(a, days)) {
          const accessory = owns && it.tags.includes("has_generator");
          if (!accessory) expect(stageRank(itemStage(it)), `${name} ${days} days: ${it.id} (${itemStage(it)})`).toBeLessThanOrEqual(stageRank(horizonStage(days)));
        }
      }
    }
  }, 300_000);

  it("each list includes everything from the shorter lists (a slot counts when a level of it is there, an item counts when a longer list replaces it)", async () => {
    for (const [name, a] of households) {
      const lists = await Promise.all(HORIZONS.map((d) => listFor(a, d)));
      const key = (i: { id: string; group?: string }) => i.group ?? i.id;
      for (let k = 1; k < HORIZONS.length; k++) {
        const longer = new Set(lists[k].map(key));
        // (an item a longer list replaces on purpose, like fuel cans and cords when a standby generator is chosen, is covered)
        const replaced = new Set(lists[k].flatMap((x) => x.excludes ?? []));
        for (const it of lists[k - 1]) expect(longer.has(key(it)) || replaced.has(it.id), `${name}: ${it.id} is in the ${HORIZONS[k - 1]}-day list but not the ${HORIZONS[k]}-day list`).toBe(true);
      }
    }
  }, 300_000);

  it("the 3-day list is a small kit: no generator, solar, big power gear, long-term water or food storage", async () => {
    for (const [name, a] of households) {
      const ids = (await listFor(a, 3)).map((i) => i.id);
      for (const id of ["generator-small", "generator-dual", "generator-standby", "solar-panel", "power-station", "power-station-large", "power-station-house", "water-drum", "firewood", "sat-messenger", "filter-gravity"]) expect(ids, `${name}: ${id}`).not.toContain(id);
    }
  }, 300_000);
});

describe("owner's decisions on specific items", () => {
  it("window protection: plywood or film stays at 3 days for hurricane-zone households at the Essential level; shutters and panels are a 2-week item", async () => {
    const essential = { ...SAMPLE_HOUSEHOLD, budget: "under_500" } as Answers; // new plans start at Essential
    expect(await bought(essential, 3)).toContain("window-plywood");
    expect(await bought(essential, 3)).not.toContain("window-protection");
    expect(await bought(essential, 14)).toContain("window-plywood");
    const standard = { ...SAMPLE_HOUSEHOLD, budget: "1500_5000" } as Answers;
    expect(await bought(standard, 3)).toContain("window-plywood");
    expect(await bought(standard, 3)).not.toContain("window-protection");
    expect(await bought(standard, 14)).toContain("window-protection"); // the higher level, at 2 weeks
    expect(await bought({ ...SAMPLE_HOUSEHOLD, homeType: "apartment" } as Answers, 3)).not.toContain("window-plywood");
  });

  it("a powered medical device keeps its battery in the 3-day list", async () => {
    const dev = { ...SAMPLE_HOUSEHOLD, poweredDevices: ["oxygen"] } as Answers;
    for (const days of [3, 14]) expect(await bought(dev, days), `${days} days`).toContain("med-battery");
  });

  it("the satellite messenger is Go further only", async () => {
    const prem = { ...SAMPLE_HOUSEHOLD, gearChoices: { "two-way": "premium" } } as Answers;
    expect(await bought(prem, 14)).not.toContain("sat-messenger");
    expect(await bought(prem, 30)).toContain("sat-messenger");
  });

  it("generator, firewood and the water drum are 2-week items", async () => {
    const big = { ...LARGEST } as Answers;
    expect(await bought(big, 3)).not.toContain("water-drum");
    expect(await bought(big, 14)).toContain("water-drum");
    const wood = { ...SAMPLE_HOUSEHOLD, heatSources: ["wood"] } as Answers;
    expect(await bought(wood, 3)).not.toContain("firewood");
    expect(await bought(wood, 14)).toContain("firewood");
    const none = { ...SAMPLE_HOUSEHOLD, backupPower: "none" } as Answers;
    expect((await bought(none, 3)).some((id) => id.startsWith("generator"))).toBe(false);
    expect((await bought(none, 14)).some((id) => id.startsWith("generator"))).toBe(true);
  });
});

describe("safety text travels with its item", () => {
  const text = async (a: Answers, days: number) => documentStrings((await buildPlan({ ...a, scenarioDays: days })).document).join("\n");

  it("a 3-day list with no generator has no generator buying advice, fuel math or inlet advice; the 2-week plan does", async () => {
    const none = { ...SAMPLE_HOUSEHOLD, backupPower: "none" } as Answers;
    const three = await text(none, 3);
    for (const gone of [/Buy the generator/, /recommended below/, /generator hours a day/, /Fuel math at/, /inlet \+ interlock/]) expect(three, String(gone)).not.toMatch(gone);
    expect(three).toContain("Generators are on the longer lists.");
    expect(three).toMatch(/Never plug a generator into a wall outlet/); // general safety rules are always there
    expect(three).toContain("Connecting a generator to your house");
    expect(three).toMatch(/Never back-feed your house/);
    const two = await text(none, 14);
    expect(two).toMatch(/Buy the generator/);
    expect(two).toContain("Connecting a generator to your house");
  });

  it("a household that owns a portable generator keeps its safety text, and its fuel accessories, at 3 days", async () => {
    const owns = { ...SAMPLE_HOUSEHOLD, backupPower: "portable_generator" } as Answers;
    const three = await text(owns, 3);
    expect(three).toContain("Connecting a generator to your house");
    expect(three).toMatch(/Fuel math at/);
    const ids = await bought(owns, 3);
    for (const id of ["fuel-cans", "generator-cord"]) expect(ids, id).toContain(id);
  });

  it("window protection text comes with its item: the 3-day plan lists the plywood/film option", async () => {
    const t = await text({ ...SAMPLE_HOUSEHOLD, budget: "under_500" } as Answers, 3);
    expect(t).toContain("Window protection (plywood or film)");
  });
});

describe("a catalog with no stage tags (production not re-seeded yet)", () => {
  const bare: CatalogItem[] = SEED_CATALOG.map(({ stage: _stage, ...rest }) => rest as CatalogItem);
  const plan = (a: Answers, days: number, catalog: CatalogItem[]) => generatePlan({ ...a, scenarioDays: days }, { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "test-20" } }, catalog, { useLlm: false, now: TEST_NOW });
  const ids = async (a: Answers, days: number, catalog: CatalogItem[]) => (await plan(a, days, catalog)).computed.budget.picks.map((p) => p.item.id).sort();

  it("uses the seed's stage for each item id, not the 3-day list", async () => {
    for (const i of bare) expect(i.stage, i.id).toBeUndefined();
    for (const i of SEED_CATALOG) expect(itemStage({ id: i.id }), i.id).toBe(i.stage);
    for (const [name, a] of households.slice(0, 6)) for (const days of HORIZONS) expect(await ids(a, days, bare), `${name} ${days} days`).toEqual(await ids(a, days, SEED_CATALOG));
  }, 300_000);

  it("an item the seed does not know defaults to 2 weeks, never 3 days", async () => {
    const extra: CatalogItem = { ...SEED_CATALOG.find((i) => i.id === "first-aid")!, id: "zz-new-item", name: "Added in the admin", qty: 1, tags: [], group: undefined, level: undefined, excludes: undefined, stage: undefined };
    expect(itemStage(extra)).toBe("w2");
    const cat = [...bare, extra];
    expect(await ids(SAMPLE_HOUSEHOLD, 3, cat)).not.toContain("zz-new-item");
    expect(await ids(SAMPLE_HOUSEHOLD, 14, cat)).toContain("zz-new-item");
    // a row read from the database with no stage tag keeps no stage
    const row = catIn({ ...extra, stage: "w2" });
    expect(catOut({ ...row, tags: row.tags.filter((t) => !t.startsWith("stage:")) }).stage).toBeUndefined();
  });
});

describe("a gear choice that is on a longer list", () => {
  const prem = { ...SAMPLE_HOUSEHOLD, backupPower: "none", gearChoices: { generator: "premium" } } as Answers;
  const note = "The whole-home standby generator is on your Go further list.";
  const notes = async (a: Answers, days: number) => {
    const { document, computed } = await buildPlan({ ...a, scenarioDays: days });
    const found = document.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === "products" ? b.items.flatMap((i) => (i.slotNote ? [i.slotNote] : [])) : [])));
    return { found, slot: computed.budget.slots.find((x) => x.group === "generator"), picks: computed.budget.picks.map((p) => p.item.id) };
  };

  it("falls back to the next level down and says so on the slot, never silently", async () => {
    const r = await notes(prem, 14);
    expect(r.picks).not.toContain("generator-standby");
    expect(r.slot?.chosen).toBe("generator-dual"); // the next level down
    expect(r.slot?.unavailable?.itemId).toBe("generator-standby");
    expect(r.found).toEqual([note]);
  });

  it("no note when the choice is on the list, or when nothing was chosen", async () => {
    expect((await notes(prem, 90)).found).toEqual([]);
    expect((await notes(prem, 90)).picks).toContain("generator-standby");
    expect((await notes({ ...prem, gearChoices: {} } as Answers, 14)).found).toEqual([]);
  });

  it("the note is on the plan page's slot (rendered)", async () => {
    const { document } = await buildPlan({ ...prem, scenarioDays: 14 });
    const html = renderToStaticMarkup(createElement(PlanView, { doc: document, planId: "x" }));
    expect(html).toContain('data-testid="slot-note"');
    expect(html.replace(/&#x27;/g, "'")).toContain(note);
  }, 120_000);
});
