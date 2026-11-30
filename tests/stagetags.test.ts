import { describe, expect, it } from "vitest";
import type { Answers } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { catIn, catOut } from "@/lib/catalog/db";
import { horizonStage, STAGES, stageRank } from "@/lib/catalog/types";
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
    for (const id of ["co-alarm", "water-jug", "water-bricks", "lights", "radio", "first-aid", "power-bank", "toilet-kit", "med-battery", "flood-kit", "go-bag", "buddy-heater", "sleep-system", "window-plywood", "food-freeze-dried", "storage-kit"]) expect(stageOf.get(id), id).toBe("d3");
    // bigger gear for outages of up to 2 weeks
    for (const id of ["generator-small", "generator-dual", "gen-cord", "gas-cans", "inlet-interlock", "firewood", "water-drum", "power-station", "power-station-house", "window-protection", "sump-backup", "camp-stove", "coolers", "gmrs"]) expect(stageOf.get(id), id).toBe("w2");
    // Go further only (the satellite messenger moved here, owner decision)
    for (const id of ["sat-messenger", "generator-standby", "solar-panel", "power-station-large", "power-station-house-large", "canvas-tent", "raw-land-cabin"]) expect(stageOf.get(id), id).toBe("far");
    expect(at("d3").length + at("w2").length + at("far").length).toBe(SEED_CATALOG.length);
  });

  it("the stage tag is stored in the item's tags (no database column) and comes back unchanged", () => {
    for (const i of SEED_CATALOG) {
      const row = catIn(i);
      expect(row.tags.filter((t) => t.startsWith("stage:")), i.id).toEqual(i.stage === "d3" ? [] : [`stage:${i.stage}`]);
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
          if (!accessory) expect(stageRank(it.stage), `${name} ${days} days: ${it.id} (${it.stage})`).toBeLessThanOrEqual(stageRank(horizonStage(days)));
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
    for (const id of ["gas-cans", "gen-cord"]) expect(ids, id).toContain(id);
  });

  it("window protection text comes with its item: the 3-day plan lists the plywood/film option", async () => {
    const t = await text({ ...SAMPLE_HOUSEHOLD, budget: "under_500" } as Answers, 3);
    expect(t).toContain("Window protection (plywood or film)");
  });
});
