import { describe, expect, it } from "vitest";
import { GRID_LINE } from "@/lib/plan/grid";
import { documentStrings } from "@/lib/safety/linter";
import { docForStage } from "@/lib/plan/stage";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";

/** GRID-01: one plain line says the plan assumes no grid power for the length the household chose. */
describe("GRID-01", () => {
  it("the line is exact", () => expect(GRID_LINE).toBe("This plan assumes no grid power for the length you choose."));

  it("every persona's plan, at every stage, says it once in the planning assumptions", async () => {
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan(p.a);
      for (const st of (doc.overview?.stages ?? []).map((s) => s.key as "d3" | "w2" | "far")) {
        const view = docForStage(doc, st);
        const snap = view.sections.find((s) => s.id === "snapshot")!;
        expect(snap.blocks[0], `${p.name} ${st}`).toMatchObject({ type: "paragraph", text: GRID_LINE });
        expect(documentStrings(view).filter((x) => x === GRID_LINE), `${p.name} ${st}`).toHaveLength(1);
      }
    }
  }, 300_000);
});
