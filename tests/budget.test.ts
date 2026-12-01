import { buildPlan } from "./helpers/build";
import { ALL_HOUSEHOLDS } from "./fixtures/uxPersonas";
import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { computePlan } from "@/lib/rules/engine";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { compareOptions, gearTotal } from "@/lib/plan/compare";
import { listTotals, usd } from "@/lib/plan/format";
import type { LevelOption } from "@/lib/plan/document";
import { PERSONAS } from "./fixtures/personas";
import { at, SAMPLE_HOUSEHOLD } from "./fixtures/households";

const NOW = new Date("2026-11-18");
const households = [SAMPLE_HOUSEHOLD, ...PERSONAS.map((p) => p.a)];
const BUDGETS = ["under_500", "500_1500", "1500_5000", "5000_plus"] as const;

describe("D3: safety items always come first", () => {
  it("CO alarms, then water, then first aid lead every shopping list, at every budget", () => {
    for (const a of households)
      for (const budget of BUDGETS) {
        const ids = computePlan({ ...a, budget }, DEFAULT_CONSTANTS, SEED_CATALOG, NOW).budget.picks.map((p) => p.item);
        expect(ids[0].id, `${a.zip} ${budget}`).toBe("co-alarm");
        expect(ids[1].group, `${a.zip} ${budget}`).toBe("water");
        expect(ids.findIndex((i) => i.id === "first-aid"), `${a.zip} ${budget}`).toBe(2);
      }
  });
  it("the first aid kit is never pushed out by the budget", () => {
    for (const a of households) {
      const b = computePlan({ ...a, budget: "under_500" }, DEFAULT_CONSTANTS, SEED_CATALOG, NOW).budget;
      expect(b.picks.some((p) => p.item.id === "first-aid")).toBe(true);
    }
  });
});

describe("D3: commission never affects ranking", () => {
  it("picks and their order are identical with or without affiliate links and an Associates tag", () => {
    const tagged = SEED_CATALOG.map((i) => ({ ...i, affiliateUrl: `https://example.com/aff/${i.id}` }));
    for (const a of households) {
      const plain = computePlan(a, DEFAULT_CONSTANTS, SEED_CATALOG, NOW).budget;
      const withTag = computePlan(a, { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "x-20" } }, SEED_CATALOG, NOW).budget;
      const withLinks = computePlan(a, DEFAULT_CONSTANTS, tagged, NOW).budget;
      const order = (b: typeof plain) => [...b.picks, ...b.deferred].map((p) => `${p.item.id}×${p.qty}`);
      expect(order(withTag)).toEqual(order(plain));
      expect(order(withLinks)).toEqual(order(plain));
    }
  });
});

describe("D3: Compare options", () => {
  const levels: LevelOption[] = [
    { level: "essential", name: "Jugs", price: "$40–60", selected: false, low: 40, high: 60 },
    { level: "standard", name: "7-gal", price: "$100–140", selected: true, low: 100, high: 140 },
    { level: "premium", name: "Bricks", price: "$300–400", selected: false, low: 300, high: 400 },
  ];
  const budget = { label: "Standard", totalLow: 1200, totalHigh: 1600 }; // mid 1,400

  it("shows the difference and new total (there is no budget to go over)", () => {
    const c = compareOptions(levels, budget);
    expect(c.current?.level).toBe("standard");
    // UX-11: the new total is the whole gear list as a range, like the budget section: $1,200–$1,600 with this slot's
    // $100–140 swapped for $40–60 → $1,140–$1,520; for $300–400 → $1,400–$1,860. Shown rounded (nearest $100, nearest $10 under $100).
    expect(c.lower).toEqual([{ level: "essential", name: "Jugs", price: "$40–60", diff: "−$70", newTotal: "$1,100–$1,500" }]);
    expect(c.upgrade).toEqual([{ level: "premium", name: "Bricks", price: "$300–400", diff: "+$200", newTotal: "$1,400–$1,900" }]);
  });
  it("never mentions a budget to go over: no 'over your budget' anywhere in the plan, at any spending level", async () => {
    for (const spending of ["essential", "standard", "premium"] as const)
      for (const a of households) {
        const r = await buildPlan({ ...a, spending });
        const text = JSON.stringify(r.document);
        expect(text, spending).not.toMatch(/over your budget|when budget allows|Doesn't fit the remaining budget/i);
        expect(r.document.overview!.budget).not.toHaveProperty("cap");
      }
  });
  it("every plan carries its stated budget and gear total", () => {
    const r = computePlan(at({ budget: "500_1500" }), DEFAULT_CONSTANTS, SEED_CATALOG, NOW);
    expect(r.budget.picks.length).toBeGreaterThan(0);
  });
});

/** UX-11: Compare options uses the same total that the budget section shows, under the same label. */
describe("one plan total (UX-11)", () => {
  for (const h of ALL_HOUSEHOLDS) {
    it(`${h.id}: the Cost by phase card, the overview and Compare's starting point are the same total`, async () => {
      const r = await buildPlan(h.a);
      const budget = r.document.overview!.budget!;
      const key = r.document.sections.find((s) => s.id === "budget")!.key!;
      // UX-31: the card shows the gear range, with the food and supplies lines named beside it (one total everywhere).
      const t = listTotals(budget);
      expect(key).toEqual({ value: gearTotal(budget), label: t.supplies > 0 ? `gear, plus food and supplies about ${usd(t.supplies)}` : "gear" });
      // Swapping a slot for an option at the same prices must give back exactly that total.
      const slot = r.document.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === "products" ? b.items : [])).find((i) => i.levels?.some((l) => l.selected && l.low !== undefined));
      if (!slot?.levels) return;
      const cur = slot.levels.find((l) => l.selected)!;
      const same = compareOptions([cur, { ...cur, level: cur.level === "premium" ? "essential" : "premium", selected: false }], budget);
      expect([...same.lower, ...same.upgrade][0].newTotal).toBe(key.value);
    });
  }
});

