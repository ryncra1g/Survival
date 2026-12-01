import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanView } from "@/components/PlanView";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderPlanEmail } from "@/lib/email/render";
import { GO_FURTHER_DAYS } from "@/lib/rules/constants";
import { defaultStage } from "@/lib/plan/short";
import { docForStage } from "@/lib/plan/stage";
import { PERSONAS } from "./fixtures/personas";
import { PRINT_HOUSEHOLDS } from "./fixtures/largest";
import { buildPlan } from "./helpers/build";
import { pageTexts } from "./helpers/pdfText";

const households = [...PERSONAS.map((p) => [p.name, p.a] as const), ...PRINT_HOUSEHOLDS];
const live = { rev: 1, ownedItems: [] as string[], haveAmounts: {} };
const bytes = (x: unknown) => Buffer.byteLength(JSON.stringify(x));

describe("Go further is on every plan", () => {
  it("every persona has 3 days, 2 weeks and Go further (90 days), and the stage filter shows all three", async () => {
    for (const [name, a] of households) {
      const { document: doc } = await buildPlan(a);
      const stages = doc.overview!.stages!;
      expect(stages.map((s) => s.key), name).toEqual(["d3", "w2", "far"]);
      const far = stages.find((s) => s.key === "far")!;
      const farDays = (a as { scenarioDays: number }).scenarioDays > 14 ? (a as { scenarioDays: number }).scenarioDays : GO_FURTHER_DAYS;
      expect(far.days, name).toBe(farDays);
      const html = renderToStaticMarkup(createElement(PlanView, { doc, planId: "x", live })).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      for (const label of ["3 days", "2 weeks", `Go further: ${farDays} days`]) expect(html, `${name}: ${label}`).toContain(label);
    }
  }, 600_000);

  it("an older saved answer of 30 days keeps 30; the plan's own horizon is the one without its own print data", async () => {
    const base = PERSONAS[0].a;
    for (const days of [14, 30, 90] as const) {
      const { document: doc } = await buildPlan({ ...base, scenarioDays: days });
      const far = doc.overview!.stages!.find((s) => s.key === "far")!;
      expect(far.days).toBe(days > 14 ? days : GO_FURTHER_DAYS);
      expect(defaultStage(doc.overview), String(days)).toBe(days > 14 ? "far" : "w2");
    }
  }, 300_000);

  it("Go further shows its own amounts, and the short PDF, fridge sheet and email still stop at 2 weeks", async () => {
    const { document: doc } = await buildPlan(PERSONAS[0].a);
    const view = docForStage(doc, "far");
    expect(view.sections.find((s) => s.id === "food")!.summary).toContain("90 days");
    expect(doc.sections.find((s) => s.id === "food")!.summary).not.toContain("90 days");
    const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "x", planUrl: "https://app.example/plan/x", pdfAttached: true };
    const e = renderPlanEmail(doc, { ...meta, stage: "far" });
    expect(e.text).not.toMatch(/90 days/);
    for (const render of [renderPlanPdf, renderFridgeChecklist]) {
      const text = (await pageTexts(await render(doc, { stage: "far" }))).join(" ");
      expect(text).not.toMatch(/Go further: 90 days|90 days:/);
    }
  }, 300_000);

  it("the stored plan stays within +50% of its size when it gains the Go further list (trimmed to the sections that differ)", async () => {
    for (const [name, a] of households) {
      const { document: doc, computed } = await buildPlan({ ...a, scenarioDays: 14 });
      const without = { ...doc, overview: { ...doc.overview!, stages: doc.overview!.stages!.filter((s) => s.key !== "far") } };
      // what is stored for a plan: the document and the computed quantities
      expect((bytes(doc) + bytes(computed)) / (bytes(without) + bytes(computed)), name).toBeLessThan(1.5);
    }
  }, 600_000);
});
