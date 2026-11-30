import { describe, expect, it } from "vitest";
import { renderPlanEmail } from "@/lib/email/render";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { docForStage } from "@/lib/plan/stage";
import { aiSummary } from "@/lib/plan/aiSummary";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";
import { pageTexts } from "./helpers/pdfText";

/** The short list is "3 days" everywhere (header, cards, printouts, email), never "72 hours": official sources are quoted by name, not reworded. */
const BAD = /72[ -]?hours?|72-hr|\b72h\b/i;
const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "x", planUrl: "https://app.example/plan/x", pdfAttached: true };

describe("3 days, not 72 hours", () => {
  it("no persona's plan, at any stage, says 72 hours", async () => {
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan({ ...p.a, scenarioDays: 3 });
      expect(JSON.stringify(doc), `${p.name}: 3-day plan`).not.toMatch(BAD);
      expect(doc.subtitle, p.name).toContain("3 days");
      const full = await buildPlan(p.a);
      for (const st of ["d3", "w2", "far"] as const) if (full.document.overview?.stages?.some((s) => s.key === st)) expect(JSON.stringify(docForStage(full.document, st)), `${p.name} ${st}`).not.toMatch(BAD);
    }
  }, 300_000);

  it("the short PDF, fridge sheet, email (HTML and text) and the AI summary say 3 days", async () => {
    const { document: doc, computed } = await buildPlan(PERSONAS[0].a);
    const email = renderPlanEmail(doc, { ...meta, stage: "d3" });
    expect(email.html.replace(/<[^>]+>/g, " ")).not.toMatch(BAD);
    expect(email.text).not.toMatch(BAD);
    expect(email.subject).not.toMatch(BAD);
    expect(email.text).toContain("3 days");
    for (const buf of [await renderPlanPdf(doc, { stage: "d3" }), await renderFridgeChecklist(doc, { stage: "d3" })]) expect((await pageTexts(buf)).join(" ")).not.toMatch(BAD);
    const three = await buildPlan({ ...PERSONAS[0].a, scenarioDays: 3 });
    expect(aiSummary(three.document, three.computed.answers)).not.toMatch(BAD);
    void computed;
  }, 300_000);
});
