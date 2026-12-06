import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AFFILIATE_DISCLOSURE, AMAZON_STATEMENT } from "@/lib/affiliate";
import { PlanView } from "@/components/PlanView";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderPlanEmail } from "@/lib/email/render";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";
import { pageTexts } from "./helpers/pdfText";

const strip = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ");

describe("Amazon Associates statement (owner decision 2026-12-06)", () => {
  it("is one constant", () => expect(AMAZON_STATEMENT).toBe("As an Amazon Associate I earn from qualifying purchases."));
  it("is used by the footer and the About, Sources and Terms pages (from the constant, not retyped)", () => {
    for (const f of ["app/layout.tsx", "app/about/page.tsx", "app/sources/page.tsx", "app/terms/page.tsx"]) {
      const src = fs.readFileSync(f, "utf8");
      expect(src, f).toContain("AMAZON_STATEMENT");
      expect(src, f).not.toContain("qualifying purchases");
    }
    expect(fs.readFileSync("app/layout.tsx", "utf8")).toContain("AFFILIATE_DISCLOSURE");
  });
  it("the web plan shows it beside Buy links with no tag set; email, PDFs and the fridge sheet never do", async () => {
    const live = { rev: 1, ownedItems: [] as string[], haveAmounts: {} };
    const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "x", planUrl: "https://app.example/plan/x", pdfAttached: true };
    for (const p of PERSONAS.slice(0, 3)) {
      const { document: doc } = await buildPlan(p.a);
      const html = strip(renderToStaticMarkup(createElement(PlanView, { doc, planId: "x", live })));
      expect(html, p.name).toContain(AMAZON_STATEMENT);
      expect(html, p.name).toContain("may earn");
      const e = renderPlanEmail(doc, { ...meta, stage: "w2" });
      expect(e.text + e.html, p.name).not.toMatch(/Amazon Associate/i);
      expect((await pageTexts(await renderPlanPdf(doc, { stage: "w2" }))).join(" "), p.name).not.toMatch(/Amazon Associate/i);
      expect((await pageTexts(await renderFridgeChecklist(doc, { stage: "w2" }))).join(" "), p.name).not.toMatch(/Amazon Associate/i);
    }
  }, 300_000);
  it("the plain-English line stays next to it", () => expect(AFFILIATE_DISCLOSURE).toMatch(/commission/));
});
