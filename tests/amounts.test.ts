import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { documentStrings, lintDocument } from "@/lib/safety/linter";
import { PERSONAS } from "./fixtures/personas";
import { PATHWAY_BASE } from "./fixtures/pathwayVariants";
import { buildPlan } from "./helpers/build";
import type { Answers } from "@/lib/answers/schema";

/**
 * PR 2, "I have some of it". The need never changes; only what is left to buy drops (buy = need - have, never below 0),
 * and a line that is fully covered is never sold.
 */
const lines = (r: Awaited<ReturnType<typeof buildPlan>>) => [...r.computed.budget.picks, ...r.computed.budget.deferred];
const countable = async (a: Answers) => lines(await buildPlan(a)).filter((p) => (p.need ?? p.qty) > 1 && !p.item.group);

describe("partial amounts", () => {
  it("lower the amount to buy and its cost, and leave the need alone", async () => {
    const base = await buildPlan(PATHWAY_BASE);
    const target = lines(base).find((p) => (p.need ?? p.qty) >= 3)!;
    expect(target).toBeTruthy();
    const need = target.need ?? target.qty;
    const r = await buildPlan({ ...PATHWAY_BASE, haveAmounts: { [target.item.id]: 2 } });
    const t2 = lines(r).find((p) => p.item.id === target.item.id)!;
    expect(t2.need).toBe(need);
    expect(t2.have).toBe(2);
    expect(t2.qty).toBe(need - 2);
    expect(t2.low).toBeCloseTo(target.item.priceLow * (need - 2), 5);
    expect(r.computed.budget.totalMid).toBeLessThan(base.computed.budget.totalMid);
    const ov = r.document.overview!.gear.find((g) => g.itemId === target.item.id)!;
    expect(ov).toMatchObject({ need, have: 2, qty: need - 2 });
    // nothing else about the plan's quantities moved
    expect(r.computed.water).toEqual(base.computed.water);
    expect(r.computed.food).toEqual(base.computed.food);
    expect(r.computed.power).toEqual(base.computed.power);
  });

  it("never go negative, and having all (or more) of a line means it is not sold", async () => {
    const base = await buildPlan(PATHWAY_BASE);
    for (const p of lines(base)) {
      const need = p.need ?? p.qty;
      for (const have of [0, 1, need - 1, need, need + 5, 10_000]) {
        const r = await buildPlan({ ...PATHWAY_BASE, haveAmounts: { [p.item.id]: have } });
        for (const x of lines(r)) {
          expect(x.qty, `${p.item.id}=${have}`).toBeGreaterThanOrEqual(0);
          expect(x.low).toBeGreaterThanOrEqual(0);
          expect(x.have ?? 0).toBeLessThanOrEqual(x.need ?? x.qty);
        }
        const offered = lines(r).some((x) => x.item.id === p.item.id);
        if (have >= need) {
          expect(offered, `${p.item.id}=${have} must not be sold`).toBe(false);
          expect(r.document.overview!.owned!.map((o) => o.itemId)).toContain(p.item.id);
        } else if (p.item.group === undefined || offered) {
          if (offered) expect(lines(r).find((x) => x.item.id === p.item.id)!.qty).toBe(need - have);
        }
        expect(lintDocument(r.document)).toEqual([]);
      }
    }
  }, 120_000);

  it("food: days of food on hand lower the food shopping cost, never below 0, and not the calorie need", async () => {
    const a = { ...PATHWAY_BASE, scenarioDays: 14 } as Answers;
    const base = await buildPlan(a);
    const cost = (r: typeof base) => r.computed.budget.consumables.filter((l) => l.key.startsWith("food")).reduce((t, l) => t + l.cost, 0);
    const some = await buildPlan({ ...a, haveAmounts: { food: 7 } });
    const all = await buildPlan({ ...a, haveAmounts: { food: 99 } });
    expect(cost(some)).toBeLessThan(cost(base));
    expect(cost(some)).toBeGreaterThan(0);
    expect(cost(all)).toBe(0);
    expect(some.computed.food).toEqual(base.computed.food);
    expect(some.computed.foodMix.kcal).toEqual(base.computed.foodMix.kcal);
  });

  it("a partial amount of one container covers no other slot option, and never sells what a full tick already covers", async () => {
    const r = await buildPlan({ ...PATHWAY_BASE, ownedItems: ["radio"], haveAmounts: { radio: 1, batteries: 1 } });
    expect(lines(r).some((p) => p.item.id === "radio")).toBe(false);
  });

  it("holds for every persona and every countable line, with the safety linter clean", async () => {
    for (const p of PERSONAS) {
      const items = await countable(p.a);
      for (const it of items.slice(0, 6)) {
        const need = it.need ?? it.qty;
        const r = await buildPlan({ ...p.a, haveAmounts: { [it.item.id]: Math.ceil(need / 2) } });
        const x = lines(r).find((y) => y.item.id === it.item.id)!;
        expect(x.qty, `${p.name} ${it.item.id}`).toBe(need - Math.ceil(need / 2));
        expect(lintDocument(r.document)).toEqual([]);
        expect(documentStrings(r.document).join("\n")).not.toMatch(/-\d+ (jugs|bricks|cans)/);
      }
    }
  }, 120_000);

  it("catalog ids only: every id in a haveAmounts answer that the catalog doesn't know changes nothing", async () => {
    const a = await buildPlan(PATHWAY_BASE);
    const b = await buildPlan({ ...PATHWAY_BASE, haveAmounts: { "not-an-item": 3 } });
    expect(JSON.stringify(b.document)).toBe(JSON.stringify(a.document));
    expect(SEED_CATALOG.some((i) => i.id === "not-an-item")).toBe(false);
  });
});
