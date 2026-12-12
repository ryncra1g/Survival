import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { generatePlan } from "@/lib/plan/generate";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { NEVER_BACKFEED, TRANSFER_RULE } from "@/lib/safety/required";
import { lintText } from "@/lib/safety/linter";
import { isAmazon } from "@/lib/affiliate";
import { PERSONAS } from "./fixtures/personas";
import { SAMPLE_HOUSEHOLD, at } from "./fixtures/households";

/** PR N: four free steps (text only). Three for everyone, the EV one only for a household whose vehicle is an EV. */
const NOW = new Date("2026-11-18");
const plan = async (a: typeof SAMPLE_HOUSEHOLD) => (await generatePlan(a, DEFAULT_CONSTANTS, SEED_CATALOG, { useLlm: false, now: NOW })).document;
const items = (doc: PlanDocument) =>
  doc.sections.flatMap((s) => s.blocks).filter((b): b is Extract<Block, { type: "checklist" }> => b.type === "checklist").flatMap((b) => b.items);
const find = (doc: PlanDocument, id: string) => items(doc).find((i) => i.id === id);

describe("free steps (PR N)", () => {
  it("the first sentence of TRANSFER_RULE is exactly the never-back-feed rule, so the power section is unchanged", () => {
    expect(TRANSFER_RULE.startsWith(NEVER_BACKFEED + " ")).toBe(true);
  });

  it("every household gets the satellite, offline-maps and offline-reference steps, each with an official link or a Buy option, and none sells anything new", async () => {
    for (const p of PERSONAS) {
      const doc = await plan(p.a);
      const sat = find(doc, "month-satellite");
      expect(sat?.text, p.name).toBe("Check whether your phone can text by satellite when there's no signal, and try its demo.");
      expect(sat?.link?.url, p.name).toMatch(/^https:\/\/support\.apple\.com\//);
      expect(find(doc, "month-offline-maps")?.text, p.name).toMatch(/^Download offline maps of your area on your phone, and keep a paper map in /);
      expect(find(doc, "month-offline-reference")?.link?.url, p.name).toBe("https://www.ready.gov/plan");
      for (const id of ["month-satellite", "month-offline-maps", "month-offline-reference", "month-ev-power"]) {
        const it = find(doc, id);
        if (!it) continue;
        expect(lintText(it.text), `${p.name} ${id}`).toEqual([]);
        expect(it.link ? isAmazon(it.link.url) : false, `${p.name} ${id}`).toBe(false);
        expect(it.text, `${p.name} ${id}`).not.toMatch(/\$|price|plan costs|per month/i); // no plan or price claims
      }
    }
  });

  it("the paper map is 'in the car' with a vehicle and 'in your go-bag' without one", async () => {
    const withCar = await plan(SAMPLE_HOUSEHOLD);
    const noCar = await plan(at({ ...SAMPLE_HOUSEHOLD, vehicleFuels: [], noVehicle: true }));
    expect(find(withCar, "month-offline-maps")?.text).toMatch(/paper map in the car\.$/);
    expect(find(noCar, "month-offline-maps")?.text).toMatch(/paper map in your go-bag\.$/);
  });

  it("the EV step shows only when a vehicle is an EV, and reuses the never-back-feed rule word for word", async () => {
    const ev = await plan(at({ ...SAMPLE_HOUSEHOLD, vehicleFuels: ["ev"] }));
    const mixed = await plan(at({ ...SAMPLE_HOUSEHOLD, vehicleFuels: ["gas", "ev"] }));
    const step = find(ev, "month-ev-power");
    expect(step?.text).toContain(NEVER_BACKFEED);
    expect(step?.text).toMatch(/owner's manual/);
    expect(step?.text).toMatch(/bidirectional charger/);
    expect(step?.text).toMatch(/transfer or isolation system/);
    expect(step?.text).toMatch(/licensed electrician/);
    expect(step?.link?.url).toMatch(/^https:\/\/www\.energy\.gov\//);
    expect(find(mixed, "month-ev-power")).toBeTruthy();
    for (const fuels of [["gas"], ["diesel"], ["phev"], ["hybrid"], []] as const) {
      const doc = await plan(at({ ...SAMPLE_HOUSEHOLD, vehicleFuels: [...fuels], ...(fuels.length ? {} : { noVehicle: true }) }));
      expect(find(doc, "month-ev-power"), JSON.stringify(fuels)).toBeUndefined();
    }
  });

  it("the steps never tell anyone to run a generator or fuel-burning device, and carry no medication or tactical wording", async () => {
    const doc = await plan(at({ ...SAMPLE_HOUSEHOLD, vehicleFuels: ["ev"] }));
    for (const id of ["month-satellite", "month-offline-maps", "month-offline-reference", "month-ev-power"]) {
      const t = find(doc, id)!.text;
      expect(t, id).not.toMatch(/\b(generator|grill|stove|propane|gasoline|dose|dosage|weapon|ammo|tactical)\b/i);
    }
  });
});
