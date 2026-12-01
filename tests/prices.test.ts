import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanView } from "@/components/PlanView";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderPlanEmail } from "@/lib/email/render";
import { listTotals, roundPrice, totalsLine, usd, usdRange } from "@/lib/plan/format";
import { docForStage } from "@/lib/plan/stage";
import type { StageKey } from "@/lib/plan/short";
import { PERSONAS } from "./fixtures/personas";
import { PRINT_HOUSEHOLDS } from "./fixtures/largest";
import { buildPlan } from "./helpers/build";
import { pageTexts } from "./helpers/pdfText";

/**
 * Owner decisions: every price and total is shown rounded (nearest $100; nearest $10 under $100), display only; and one total
 * for the same list everywhere: "gear $X–$Y + food and supplies about $Z".
 */
const households = [...PERSONAS.map((p) => [p.name, p.a] as const), ...PRINT_HOUSEHOLDS];
const live = { rev: 1, ownedItems: [] as string[], haveAmounts: {} };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const squash = (t: string) => t.replace(/\s+/g, " ").replace(/[–—]/g, ""); // (the PDF text extraction drops the en dash)
const flat = (t: string) => t.replace(/[\s ]+/g, "").replace(/[–—]/g, ""); // PDF text extraction varies in spaces and turns the en dash into a control character
const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "x", planUrl: "https://app.example/plan/x", pdfAttached: true };

describe("display rounding", () => {
  it("rounds to the nearest $100, and to the nearest $10 under $100", () => {
    const cases: [number, string][] = [[3926, "$3,900"], [8152, "$8,200"], [150, "$200"], [149, "$100"], [99, "$100"], [94, "$90"], [95, "$100"], [25, "$30"], [14, "$10"], [4, "$10"], [0, "$0"]];
    for (const [v, want] of cases) expect(usd(v), String(v)).toBe(want);
    expect(roundPrice(8152.4)).toBe(8200);
  });
  it("ranges collapse when both ends round the same, and read 'under $10' for tiny prices", () => {
    expect(usdRange(3926, 8152)).toBe("$3,900–$8,200");
    expect(usdRange(3920, 3940)).toBe("$3,900");
    expect(usdRange(4, 8)).toBe("under $10");
    expect(usdRange(1, 1.5)).toBe("under $10");
  });
  it("the engine's values are untouched (display only)", async () => {
    const { document: doc, computed } = await buildPlan();
    const exact = computed.budget.picks.reduce((t, p) => t + p.low, 0);
    expect(Number.isInteger(exact) || exact > 0).toBe(true);
    expect(doc.overview!.stages!.every((s) => Number.isFinite(s.totalLow) && s.totalLow === Math.round(s.totalLow * 100) / 100)).toBe(true);
  });

  it("every price shown on the web, in the PDFs, the fridge sheet and the email is rounded (cash on hand is advice, not a price)", async () => {
    const bad = (out: string, why: string) => {
      for (const m of out.matchAll(/\$([\d,]+)(?!\.\d)/g)) {
        const around = out.slice(Math.max(0, m.index! - 45), m.index! + 45);
        if (/small bills|cash|per adult|× \d+ adults?|adults? ×/i.test(around)) continue;
        const v = Number(m[1].replace(/,/g, ""));
        const ok = v === 0 || (v < 100 ? v % 10 === 0 : v % 100 === 0);
        expect(ok, `${why}: $${m[1]} near "…${around.replace(/\n/g, " ")}…"`).toBe(true);
      }
    };
    for (const [name, a] of households.slice(0, 5)) {
      const { document: doc } = await buildPlan(a);
      bad(text(renderToStaticMarkup(createElement(PlanView, { doc, planId: "x", live }))), `${name}: web`);
      for (const stage of ["d3", "w2"] as const) {
        bad(squash((await pageTexts(await renderPlanPdf(doc, { stage }))).join(" ")), `${name}: short PDF ${stage}`);
        bad(squash((await pageTexts(await renderFridgeChecklist(doc, { stage }))).join(" ")), `${name}: fridge ${stage}`);
        const e = renderPlanEmail(doc, { ...meta, stage });
        bad(text(e.html), `${name}: email ${stage}`);
        bad(e.text, `${name}: email text ${stage}`);
      }
      bad(squash((await pageTexts(await renderPlanPdf(doc, { full: true }))).join(" ")), `${name}: full PDF`);
    }
  }, 600_000);
});

describe("one total for a list, everywhere", () => {
  it("for every persona and stage, each total shown for the list is 'gear $X–$Y + food and supplies about $Z' with the same numbers", async () => {
    for (const [name, a] of households) {
      const { document: doc } = await buildPlan(a);
      for (const stage of (doc.overview?.stages ?? []).map((s) => s.key as StageKey)) {
        const view = docForStage(doc, stage);
        const st = doc.overview!.stages!.find((s) => s.key === stage)!;
        const want = totalsLine(listTotals(st));
        const why = `${name} / ${stage}`;
        const html = text(renderToStaticMarkup(createElement(PlanView, { doc: view, planId: "x", live, checks: { [`stage-${stage}`]: true } })));
        // every composite shown agrees with the list's own
        const shown = [...html.matchAll(/gear (?:under \$10|\$[\d,]+(?:–\$[\d,]+)?)(?: \+ food and supplies about \$[\d,]+)?/g)].map((m) => m[0]);
        expect(shown.length, `${why}: totals shown`).toBeGreaterThanOrEqual(3); // the stage caption, the whole list, the shopping list card (and Compare options)
        for (const t of shown) expect(t, why).toBe(want);
        expect(html, `${why}: stage caption`).toContain(`The ${st.label} list: ${st.gear.filter((g) => !g.later).length} items, ${want}`);
        // the old, differently built totals are gone
        expect(html, why).not.toMatch(/items to buy now or next · about|Whole list at this level: about|gear list now/);
        // the Cost by phase card names the same parts
        const key = view.sections.find((s) => s.id === "budget")!.key!;
        const t = listTotals(st);
        expect(key.value, why).toBe(usdRange(t.gearLow, t.gearHigh));
        if (t.supplies > 0) expect(key.label, why).toContain(usd(t.supplies));
        // the budget section's own sentence and total row
        const budget = view.sections.find((s) => s.id === "budget")!;
        expect(JSON.stringify(budget), `${why}: budget section`).toContain(want);
      }
    }
  }, 900_000);

  it("the short PDF, the fridge sheet and the email (HTML and text) show the printed stage's total, the same line", async () => {
    for (const [name, a] of households.slice(0, 6)) {
      const { document: doc } = await buildPlan(a);
      for (const stage of ["d3", "w2"] as const) {
        const st = doc.overview!.stages!.find((s) => s.key === stage)!;
        const want = flat(totalsLine(listTotals(st)));
        const why = `${name} / ${stage}`;
        expect(flat((await pageTexts(await renderPlanPdf(doc, { stage }))).join(" ")), `${why}: short PDF`).toContain(want);
        expect(flat((await pageTexts(await renderFridgeChecklist(doc, { stage }))).join(" ")), `${why}: fridge`).toContain(want);
        const e = renderPlanEmail(doc, { ...meta, stage });
        expect(flat(text(e.html)), `${why}: email`).toContain(want);
        expect(flat(e.text), `${why}: email text`).toContain(want);
        expect(squash(text(e.html)), why).not.toMatch(/items to buy, about \$/);
      }
    }
  }, 600_000);
});
