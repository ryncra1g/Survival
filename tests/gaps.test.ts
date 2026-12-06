import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { documentStrings, lintDocument } from "@/lib/safety/linter";
import { GAP_TEXT } from "@/lib/plan/gapText";
import { HOWTO } from "@/lib/zip/resources";
import { PATHWAY_BASE as BASE } from "./fixtures/pathwayVariants";
import { buildPlan } from "./helpers/build";
import type { Answers } from "@/lib/answers/schema";
import type { Block, PlanDocument } from "@/lib/plan/document";

/**
 * The six gaps from the first pathway map, approved on 2026-11-29 (docs/FACTCHECK.md GAP-1 to GAP-6). G4 (plug-in
 * hybrid) is PR 4. Every new line is in FACTCHECK.md as "needs owner fact-check", and every new link has a row.
 */
const FACTCHECK = fs.readFileSync("docs/FACTCHECK.md", "utf8");
const A = (patch: Partial<Answers>) => ({ ...BASE, ...patch }) as Answers;
const dog = { type: "dog" as const, count: 1, size: "medium" as const, specialDiet: false, medications: false };
const steps = (doc: PlanDocument, sectionId: string) =>
  (doc.sections.find((s) => s.id === sectionId)?.blocks ?? []).filter((b): b is Extract<Block, { type: "checklist" }> => b.type === "checklist").flatMap((b) => b.items);
const texts = (doc: PlanDocument, sectionId: string) => steps(doc, sectionId).map((i) => i.text);
const linkOf = (doc: PlanDocument, sectionId: string, re: RegExp) => steps(doc, sectionId).find((i) => re.test(i.text))?.link?.url;

const TEXTS = GAP_TEXT;

describe("gap fixes (FACTCHECK GAP-1 to GAP-6)", () => {
  it("G1: no vehicle + pets: carrier and leash by the door, tell your ride, check transit pet rules; not with a car, not without pets", async () => {
    const d = (await buildPlan(A({ vehicleFuels: [], pets: [dog] }))).document;
    for (const t of [TEXTS.petCarrier, TEXTS.petRide, TEXTS.petTransit]) expect(texts(d, "pets")).toContain(t);
    expect(linkOf(d, "pets", /^No car\? A carrier/)).toBe(HOWTO.pets.url);
    const withCar = (await buildPlan(A({ vehicleFuels: ["gas"], pets: [dog] }))).document;
    for (const t of [TEXTS.petCarrier, TEXTS.petRide, TEXTS.petTransit]) expect(texts(withCar, "pets")).not.toContain(t);
    expect((await buildPlan(A({ vehicleFuels: [] }))).document.sections.some((s) => s.id === "pets")).toBe(false);
  });

  it("G2: apartment + powered device: tell building management, plan for elevators; the utility list; no dosing", async () => {
    const d = (await buildPlan(A({ homeType: "apartment", floors: 1, poweredDevices: ["oxygen"] }))).document;
    expect(texts(d, "power")).toContain(TEXTS.building);
    expect(texts(d, "evacuation")).toContain(TEXTS.elevators);
    expect(lintDocument(d)).toEqual([]);
    // The utility's medical-priority list is the first Priority-list step for every household with a powered device.
    expect(texts(d, "priorities").some((t) => /register with your electric utility's medical-needs \/ life-support registry/.test(t))).toBe(true);
    // A house with a device doesn't get the building lines; an apartment without one doesn't get the elevator line.
    expect(texts((await buildPlan(A({ poweredDevices: ["oxygen"] }))).document, "power")).not.toContain(TEXTS.building);
    expect(texts((await buildPlan(A({ homeType: "apartment", floors: 1 }))).document, "evacuation")).not.toContain(TEXTS.elevators);
    expect(documentStrings(d).join("\n")).not.toMatch(/\b\d+\s*(mg|ml|mcg|units?)\b/i);
  });

  it("G5: no vehicle + limited mobility: support network, paratransit, the registry step with Ready.gov's disability link", async () => {
    const d = (await buildPlan(A({ vehicleFuels: [], elderlyOrMobility: true, homeType: "apartment", floors: 1 }))).document;
    for (const t of [TEXTS.support, TEXTS.paratransit, TEXTS.elevators]) expect(texts(d, "evacuation")).toContain(t);
    expect(linkOf(d, "evacuation", /^Set up your personal support network/)).toBe(HOWTO.disability.url);
    expect(linkOf(d, "priorities", /^Register anyone with mobility or medical needs/)).toBe(HOWTO.disability.url);
    // With a car the support-network and paratransit lines aren't added.
    const car = (await buildPlan(A({ vehicleFuels: ["gas"], elderlyOrMobility: true }))).document;
    for (const t of [TEXTS.support, TEXTS.paratransit]) expect(texts(car, "evacuation")).not.toContain(t);
  });

  it("G6: an infant on formula: ready-to-feed formula (CDC link); short on space adds where formula and diapers fit", async () => {
    const formula = A({ childrenAges: [0], toddlerNeeds: ["formula"] });
    const d = (await buildPlan(formula)).document;
    expect(texts(d, "kids")).toContain(TEXTS.formula);
    expect(linkOf(d, "kids", /^Infant formula: choose ready-to-feed/)).toBe(HOWTO.infantFormula.url);
    expect(texts(d, "kids")).not.toContain(TEXTS.kitBin);
    const tight = (await buildPlan({ ...formula, storage: ["limited"] })).document;
    expect(texts(tight, "kids")).toContain(TEXTS.kitBin);
    expect(linkOf(tight, "kids", /^Keep formula, bottles/)).toBe(HOWTO.kit.url);
    // No formula, no formula advice.
    expect(texts((await buildPlan(A({ childrenAges: [4] }))).document, "kids")).not.toContain(TEXTS.formula);
  });

  it("every new line is in docs/FACTCHECK.md as 'needs owner fact-check', and every link it uses has a row", () => {
    for (const t of Object.values(TEXTS)) {
      const row = FACTCHECK.split("\n").find((l) => l.startsWith("| GAP-") && l.includes(t));
      expect(row, t).toBeTruthy();
      expect(row, t).toContain("needs owner fact-check");
    }
    for (const l of [HOWTO.disability, HOWTO.infantFormula]) expect(FACTCHECK, l.url).toContain(l.url);
  });

  it("short on space: the water steps' Buy options resolve to the compact container the plan offers (never to a bulky one it doesn't)", async () => {
    const d = (await buildPlan(A({ storage: ["limited"], adults: 4, childrenAges: [3, 7] }))).document;
    const inPlan = new Set(d.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === "products" ? b.items.map((i) => i.itemId) : [])));
    const waterSteps = d.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === "checklist" ? b.items : [])).filter((i) => /water/i.test(i.text) && i.buy?.some((id) => id.startsWith("water-")));
    expect(waterSteps.length).toBeGreaterThan(0);
    for (const step of waterSteps) {
      const offered = (step.buy ?? []).filter((id) => inPlan.has(id));
      expect(offered.length, step.text).toBeGreaterThan(0);
      // Only containers are checked: a basic filter is now on the 2-week list too (owner decision 2026-12-06) and is not a container.
      for (const id of offered.filter((x) => x.startsWith("water-") || x === "tub-bladder")) expect(["water-compact-brick", "water-compact-brick-basic", "water-bricks", "tub-bladder"], `${step.text}: ${id}`).toContain(id);
    }
  });

  it("the compact water is catalog data: two new items tagged short_on_space; the bulky containers are excluded when it applies", () => {
    const compact = SEED_CATALOG.filter((i) => i.tags.includes("short_on_space"));
    expect(compact.map((i) => i.id).sort()).toEqual(["water-compact-brick", "water-compact-brick-basic"]);
    expect(compact.map((i) => i.level).sort()).toEqual(["essential", "standard"]);
    for (const j of SEED_CATALOG.filter((i) => ["water-jug", "water-gallons"].includes(i.id))) expect(j.tags).toContain("!short_on_space");
    expect(FACTCHECK).toMatch(/\| GAP-3 \|.*needs owner fact-check/);
  });
});
