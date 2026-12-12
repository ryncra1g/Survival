import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { AnswersSchema, DEFAULT_ANSWERS, fuelsFromCounts, NEW_ANSWERS, vehicleCounts, vehiclesAnswered, type Answers } from "@/lib/answers/schema";
import { EV_CHARGE, HALF_FULL, PHEV_ADVICE, vehicleFuelSteps } from "@/lib/plan/build";
import { BIKE_TEXT } from "@/lib/plan/bikeText";
import { groupIntoChapters } from "@/lib/plan/chapters";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { documentStrings, lintDocument } from "@/lib/safety/linter";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { PATHWAY_BASE as BASE } from "./fixtures/pathwayVariants";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";

/** PR 4: vehicle counters, "No vehicle", the plug-in hybrid value and the optional bike. */
const A = (patch: Partial<Answers>) => ({ ...BASE, ...patch }) as Answers;
const FACTCHECK = fs.readFileSync("docs/FACTCHECK.md", "utf8");
const steps = (d: PlanDocument, id: string) => (d.sections.find((s) => s.id === id)?.blocks ?? []).filter((b): b is Extract<Block, { type: "checklist" }> => b.type === "checklist").flatMap((b) => b.items);

describe("vehicle counters", () => {
  it("a new questionnaire starts with nothing chosen and cannot go on until a count or 'No vehicle' is picked", () => {
    expect(NEW_ANSWERS.vehicleFuels).toEqual([]);
    expect(NEW_ANSWERS.noVehicle).toBe(false);
    expect(vehiclesAnswered(NEW_ANSWERS)).toBe(false);
    expect(vehiclesAnswered({ vehicleFuels: [], noVehicle: true })).toBe(true); // "No vehicle"
    expect(vehiclesAnswered({ vehicleFuels: ["gas"], noVehicle: false })).toBe(true); // a count
  });

  it("old answers still work: no flag, a list with repeats, an empty list, and the old four fuel values", () => {
    for (const vehicleFuels of [[], ["gas"], ["gas", "gas", "diesel"], ["ev", "hybrid"], ["diesel", "ev", "gas", "hybrid", "gas", "ev"]] as const) {
      const old = { ...DEFAULT_ANSWERS, zip: "11746", vehicleFuels: [...vehicleFuels] };
      delete (old as Partial<Answers>).noVehicle;
      const parsed = AnswersSchema.parse(old);
      expect(vehiclesAnswered(parsed)).toBe(true);
      expect(parsed.vehicleFuels).toEqual(vehicleFuels);
    }
  });

  it("counts round-trip to the stored list, at most 6 in all", () => {
    const list = fuelsFromCounts({ gas: 2, phev: 1, ev: 1 });
    expect(list).toEqual(["gas", "gas", "phev", "ev"]);
    expect(vehicleCounts(list)).toMatchObject({ gas: 2, diesel: 0, hybrid: 0, phev: 1, ev: 1 });
    expect(() => AnswersSchema.parse(A({ vehicleFuels: ["gas", "gas", "gas", "gas", "gas", "gas", "gas"] }))).toThrow();
  });
});

describe("plug-in hybrid: gas fuel advice plus charging advice", () => {
  it("has its own line; labels appear only when kinds are mixed; old combinations are unchanged", () => {
    expect(vehicleFuelSteps(["phev"])).toEqual([PHEV_ADVICE]);
    expect(vehicleFuelSteps(["phev", "phev"])).toEqual([PHEV_ADVICE]);
    expect(vehicleFuelSteps(["gas", "phev"])).toEqual([`Gas vehicles: ${HALF_FULL}`, PHEV_ADVICE]);
    expect(vehicleFuelSteps(["ev", "phev"])).toEqual([`EVs: ${EV_CHARGE}`, PHEV_ADVICE]);
    expect(vehicleFuelSteps(["gas", "ev", "phev"])).toEqual([`Gas vehicles: ${HALF_FULL}`, `EVs: ${EV_CHARGE}`, PHEV_ADVICE]);
    // as before
    expect(vehicleFuelSteps(["gas"])).toEqual([HALF_FULL]);
    expect(vehicleFuelSteps(["hybrid", "diesel"])).toEqual([HALF_FULL]);
    expect(vehicleFuelSteps(["ev"])).toEqual([EV_CHARGE]);
    expect(vehicleFuelSteps(["gas", "ev"])).toEqual([`Gas vehicles: ${HALF_FULL}`, `EVs: ${EV_CHARGE}`]);
    expect(vehicleFuelSteps([])).toEqual([]);
  });

  it("the plan carries both pieces of advice, and the trip math treats it as a gas vehicle", async () => {
    const r = await buildPlan(A({ vehicleFuels: ["phev"] }));
    const text = documentStrings(r.document).join("\n");
    expect(text).toContain(PHEV_ADVICE);
    expect(text).not.toContain(EV_CHARGE);
    expect(r.computed.evacuation!.vehicles).toBe(1);
    expect(r.computed.evacuation!.hasEv).toBe(false); // it still burns gas on a long trip
    expect(r.computed.evacuation!.oneWayGalPerVehicle).toBeGreaterThan(0);
    const ev = await buildPlan(A({ vehicleFuels: ["ev"] }));
    expect(ev.computed.evacuation!.hasEv).toBe(true);
    expect(lintDocument(r.document)).toEqual([]);
    // the fill-up paragraph never takes an EV line for the gas line (an EV and a plug-in hybrid, a long trip)
    const mixed = await buildPlan(A({ vehicleFuels: ["ev", "phev"], evacuation: { destination: "friends_family", distanceMiles: 500 } }));
    const fill = documentStrings(mixed.document).filter((t) => /fill up completely/.test(t));
    for (const t of fill) expect(t).not.toContain(EV_CHARGE);
  });

  it("the snapshot says how many of each", async () => {
    const r = await buildPlan(A({ vehicleFuels: ["gas", "gas", "phev"] }));
    const snap = r.document.sections.find((s) => s.id === "snapshot")!.blocks.find((b) => b.type === "table")!;
    expect(snap.type === "table" && snap.rows.find((x) => x[0] === "Vehicles")![1]).toBe("2 × Gasoline, Plug-in hybrid");
  });
});

describe("the optional bike and the 'Getting around' card", () => {
  it("adds one card with the bike kit; no bike, no card; it sits in Leaving home", async () => {
    const r = await buildPlan(A({ bike: true }));
    const s = r.document.sections.find((x) => x.id === "getting-around")!;
    expect(s).toBeTruthy();
    expect(s.title).toBe("Getting around");
    const list = steps(r.document, "getting-around");
    expect(list.map((i) => i.text)).toEqual([BIKE_TEXT.kit, BIKE_TEXT.water, BIKE_TEXT.hazards, BIKE_TEXT.tell]);
    expect(list[0].buy).toEqual(["bike-repair"]);
    expect(list[0].link).toBeUndefined(); // an ordinary kit: no official page to point to
    expect(list[2].link?.url).toBe("https://www.ready.gov/floods");
    expect(r.computed.budget.picks.some((p) => p.item.id === "bike-repair") || r.computed.budget.deferred.some((p) => p.item.id === "bike-repair")).toBe(true);
    expect(JSON.stringify(s.blocks)).toContain("official evacuation orders override this plan");
    expect(groupIntoChapters(r.document.sections).find((c) => c.id === "leaving")!.items.map((x) => x.id)).toContain("getting-around");
    expect(lintDocument(r.document)).toEqual([]);
    const none = await buildPlan(A({ bike: false }));
    expect(none.document.sections.some((x) => x.id === "getting-around")).toBe(false);
    expect([...none.computed.budget.picks, ...none.computed.budget.deferred].some((p) => p.item.id === "bike-repair")).toBe(false);
  });

  it("never sells a bike kit someone owns, and works for every persona", async () => {
    const owned = await buildPlan(A({ bike: true, ownedItems: ["bike-repair"] }));
    expect([...owned.computed.budget.picks, ...owned.computed.budget.deferred].some((p) => p.item.id === "bike-repair")).toBe(false);
    for (const p of PERSONAS) {
      const r = await buildPlan({ ...p.a, bike: true });
      expect(r.document.sections.some((x) => x.id === "getting-around")).toBe(true);
      expect(lintDocument(r.document)).toEqual([]);
    }
  }, 60_000);

  it("is catalog data tagged 'bike', and every new line has a 'needs owner fact-check' row", () => {
    expect(SEED_CATALOG.find((i) => i.id === "bike-repair")!.tags).toEqual(["bike"]);
    for (const t of [...Object.values(BIKE_TEXT), PHEV_ADVICE]) {
      const row = FACTCHECK.split("\n").find((l) => /^\| (BIKE|PHEV)-/.test(l) && l.includes(t));
      expect(row, t).toBeTruthy();
      // sourced rows say "needs owner review"; rows with no official source stay "needs owner fact-check"
      expect(row, t).toContain(/No official source found/.test(row!) ? "needs owner fact-check" : "needs owner review");
    }
  });
});
