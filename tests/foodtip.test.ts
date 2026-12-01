import { describe, expect, it } from "vitest";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";

const TIP = "If supplies run low and activity is reduced, healthy adults can eat about half their usual amount for a while. Don't ration for children or pregnant women.";
describe("food tip (FACTCHECK FOOD-1)", () => {
  it("every persona's Food section carries the sourced line, word for word", async () => {
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan(p.a);
      const food = doc.sections.find((s) => s.id === "food")!;
      expect(JSON.stringify(food.blocks), p.name).toContain(TIP.replace(/'/g, "'"));
    }
  }, 300_000);
});
