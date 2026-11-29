import { describe, expect, it } from "vitest";
import { deriveStorage, isShortOnSpace, NEW_ANSWERS, type Answers } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { computeSpace } from "@/lib/rules/engine";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { lintDocument } from "@/lib/safety/linter";
import { PERSONAS } from "./fixtures/personas";
import { PATHWAY_BASE as BASE } from "./fixtures/pathwayVariants";
import { buildPlan } from "./helpers/build";
import fs from "node:fs";

/** PR 5: "Short on space" replaces the storage question; the space line comes from the rules and container sizes. */
const A = (patch: Partial<Answers>) => ({ ...BASE, ...patch }) as Answers;
const FACTCHECK = fs.readFileSync("docs/FACTCHECK.md", "utf8");
const ids = (r: Awaited<ReturnType<typeof buildPlan>>) => [...r.computed.budget.picks, ...r.computed.budget.deferred].map((p) => p.item.id);

describe("the space line", () => {
  it("is the rules' gallons and bucket counts times the container sizes (hand-computed)", () => {
    // 1 US gallon = 0.13368 cu ft; a bucket is 5 gallons = 0.6684 cu ft.
    // 54 gal of water: 54 x 0.13368 = 7.218 -> 7.2. 3 buckets: 3 x 5 x 0.13368 = 2.005 -> 2.0. Total 9.2.
    expect(computeSpace(54, 3, C)).toEqual({ waterGal: 54, buckets: 3, waterCuFt: 7.2, bucketCuFt: 2.0, totalCuFt: 9.2 });
    expect(computeSpace(0, 0, C).totalCuFt).toBe(0);
    expect(computeSpace(14, 0, C).totalCuFt).toBe(1.9); // 14 x 0.13368 = 1.8715
  });

  it("every plan carries it, from its own water and buckets; the 3-day kit needs less than the whole plan", async () => {
    for (const a of [BASE, ...PERSONAS.map((p) => p.a)]) {
      const r = await buildPlan({ ...a, scenarioDays: 14 });
      const sp = r.document.overview!.space!;
      expect(sp.fullCuFt).toBe(computeSpace(r.computed.water.storedGal, r.computed.foodMix.bulk.buckets, C).totalCuFt);
      expect(sp.kitCuFt).toBeLessThanOrEqual(sp.fullCuFt);
      expect(sp.kitCuFt).toBeGreaterThan(0);
    }
  }, 120_000);
});

describe("the Short on space switch", () => {
  it("replaces the storage question: on gives compact water and the kit-bin step; old storage answers count as on", async () => {
    expect(isShortOnSpace(A({ shortOnSpace: true }))).toBe(true);
    expect(isShortOnSpace(A({ storage: ["limited"] }))).toBe(true);
    expect(isShortOnSpace(A({ storage: ["none"] }))).toBe(true);
    expect(isShortOnSpace(A({ storage: ["garage"] }))).toBe(false);
    const on = await buildPlan(A({ shortOnSpace: true }));
    const off = await buildPlan(A({}));
    expect(on.computed.tags).toContain("short_on_space");
    expect(off.computed.tags).not.toContain("short_on_space");
    expect(ids(on)).toContain("water-compact-brick");
    expect(ids(on)).not.toContain("water-jug");
    expect(JSON.stringify(on.document)).toContain("Limited space:");
    expect(JSON.stringify(off.document)).not.toContain("Limited space:");
    const legacy = await buildPlan(A({ storage: ["limited"] }));
    expect(ids(legacy)).toEqual(ids(on));
    expect(lintDocument(on.document)).toEqual([]);
  });

  it("limited mobility keeps its light containers even with the switch on (the 30 lb weight rule)", async () => {
    const r = await buildPlan(A({ shortOnSpace: true, elderlyOrMobility: true }));
    expect(r.computed.tags).not.toContain("short_on_space");
  });

  it("a new questionnaire has no storage question: storage follows what the home has", () => {
    expect(deriveStorage({ hasBasement: false, hasGarage: false, hasShed: false })).toEqual(["closets"]);
    expect(deriveStorage({ hasBasement: true, hasGarage: true, hasShed: true })).toEqual(["closets", "basement", "garage", "shed"]);
    expect(NEW_ANSWERS.shortOnSpace).toBeUndefined(); // off to start
  });
});

describe("the home kit tote", () => {
  it("is catalog data, offered once, and never sold to someone who owns it", async () => {
    expect(SEED_CATALOG.find((i) => i.id === "home-kit-tote")!.tags).toEqual([]);
    const r = await buildPlan(BASE);
    expect(ids(r).filter((i) => i === "home-kit-tote")).toHaveLength(1);
    const owned = await buildPlan({ ...BASE, ownedItems: ["home-kit-tote"] });
    expect(ids(owned)).not.toContain("home-kit-tote");
    const partial = await buildPlan({ ...BASE, haveAmounts: { "home-kit-tote": 5 } });
    expect(ids(partial)).not.toContain("home-kit-tote");
  });

  it("every new line has a FACTCHECK row", () => {
    for (const id of ["SPACE-1", "SPACE-2", "SPACE-3"]) expect(FACTCHECK).toMatch(new RegExp(String.raw`\| ${id} \|.*needs owner (review|fact-check)`));
  });
});
