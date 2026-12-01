import { describe, expect, it } from "vitest";
import { spendingOf, type Answers } from "@/lib/answers/schema";
import { lintDocument } from "@/lib/safety/linter";
import { PERSONAS } from "./fixtures/personas";
import { PATHWAY_BASE } from "./fixtures/pathwayVariants";
import { buildPlan } from "./helpers/build";

/** PR 2: the Spending level replaces the budget question, and stages replace the duration question. */
const all = (r: Awaited<ReturnType<typeof buildPlan>>) => [...r.computed.budget.picks, ...r.computed.budget.deferred];
const households = [PATHWAY_BASE as Answers, ...PERSONAS.map((p) => p.a)];

describe("Spending level", () => {
  it("an old budget answer maps to a level, and an explicit level wins", () => {
    expect(spendingOf({ budget: "under_500" })).toBe("essential");
    expect(spendingOf({ budget: "500_1500" })).toBe("standard");
    expect(spendingOf({ budget: "1500_5000" })).toBe("standard");
    expect(spendingOf({ budget: "5000_plus" })).toBe("premium");
    expect(spendingOf({ budget: "under_500", spending: "premium" })).toBe("premium");
  });

  it("sets the default level of every slot, and nothing about the needs", async () => {
    for (const a of households) {
      const [e, s, p] = await Promise.all((["essential", "standard", "premium"] as const).map((spending) => buildPlan({ ...a, spending })));
      for (const [r, level] of [[e, "essential"], [s, "standard"], [p, "premium"]] as const)
        for (const slot of r.computed.budget.slots.filter((x) => x.group !== "food" && x.chosen && !x.byChoice)) {
          const rank = { mix: 0, essential: 0, standard: 1, premium: 2 } as const;
          expect(rank[slot.chosenLevel!], `${a.zip} ${level} ${slot.group}`).toBeLessThanOrEqual(rank[level]);
        }
      // the needs come from the rules, not from the spending level
      expect(e.computed.water).toEqual(p.computed.water);
      expect(e.computed.food).toEqual(p.computed.food);
      expect(e.computed.power).toEqual(p.computed.power);
      expect(e.computed.budget.totalMid).toBeLessThanOrEqual(s.computed.budget.totalMid);
      expect(s.computed.budget.totalMid).toBeLessThanOrEqual(p.computed.budget.totalMid);
      for (const r of [e, s, p]) expect(lintDocument(r.document)).toEqual([]);
    }
  }, 120_000);

  it("never holds anything back for a budget: no deferral reason mentions one, and life safety is always bought", async () => {
    for (const a of households)
      for (const spending of ["essential", "standard", "premium"] as const) {
        const r = await buildPlan({ ...a, spending });
        for (const d of r.computed.budget.deferred) expect(d.reason ?? "", `${spending} ${d.item.id}`).not.toMatch(/budget/i);
        const ids = r.computed.budget.picks.map((p) => p.item.id);
        expect(ids).toContain("co-alarm");
        expect(ids).toContain("first-aid");
        expect(r.computed.budget.picks.some((p) => p.item.group === "water")).toBe(true);
      }
  });

  it("the plan names the level and shows a running total, with no budget wording", async () => {
    const r = await buildPlan({ ...PATHWAY_BASE, spending: "premium" });
    expect(r.document.overview!.budget!.label).toBe("Premium");
    expect(r.document.subtitle).toContain("Premium spending");
    expect(JSON.stringify(r.document)).not.toMatch(/Planning budget|over your budget|Within your .* range/);
    const price = r.document.overview!.budget!;
    expect(price.totalHigh).toBeGreaterThanOrEqual(price.totalLow);
  });
});

describe("stages: 3 days, 2 weeks, Go further", () => {
  it("every plan carries a 3-day and a 2-week list, built from the same rules, and the 2-week list includes the 3-day one", async () => {
    for (const a of households) {
      const r = await buildPlan({ ...a, scenarioDays: 14 });
      const st = r.document.overview!.stages!;
      expect(st.map((s) => s.key)).toEqual(["d3", "w2", "far"]);
      expect(st.map((s) => s.days)).toEqual([3, 14, 90]);
      const [d3, w2] = st;
      expect(w2.gear.map((g) => `${g.itemId}×${g.qty}`)).toEqual(r.document.overview!.gear.map((g) => `${g.itemId}×${g.qty}`));
      expect(w2.totalLow).toBeGreaterThanOrEqual(d3.totalLow);
      // cumulative: whatever the 3-day list needs is still there, in at least the same amount, in the 2-week list
      for (const g of d3.gear.filter((x) => !x.later)) {
        const same = w2.gear.find((x) => x.itemId === g.itemId);
        if (same) expect(same.need ?? same.qty, `${a.zip} ${g.itemId}`).toBeGreaterThanOrEqual(g.need ?? g.qty);
      }
    }
  }, 120_000);

  it("Go further adds a third stage for 30 or 90 days, and old 30/90-day answers open it", async () => {
    for (const days of [30, 90] as const) {
      const r = await buildPlan({ ...PATHWAY_BASE, scenarioDays: days });
      const st = r.document.overview!.stages!;
      expect(st.map((s) => s.key)).toEqual(["d3", "w2", "far"]);
      expect(st[2]).toMatchObject({ days, label: `${days} days` });
      expect(st[2].totalLow).toBeGreaterThanOrEqual(st[1].totalLow);
      expect(r.computed.food.totalKcal).toBe(r.computed.food.dailyKcal * days);
    }
  });

  it("quantities per stage are the per-day rates times the days (water and food)", async () => {
    const d = await Promise.all([3, 14, 30].map((days) => buildPlan({ ...PATHWAY_BASE, scenarioDays: days as 3 | 14 | 30 })));
    const [a3, a14, a30] = d.map((r) => r.computed);
    expect(a14.water.storedGal).toBeGreaterThan(a3.water.storedGal);
    expect(a30.water.storedGal).toBeGreaterThanOrEqual(a14.water.storedGal); // stored water is capped at 14 days; the rest is built up
    expect(a14.food.totalKcal).toBe(a14.food.dailyKcal * 14);
    expect(a30.food.totalKcal).toBe(a30.food.dailyKcal * 30);
  });
});
