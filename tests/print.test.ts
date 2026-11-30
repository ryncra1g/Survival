import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { shortPlan, stageChoice, safetyCallouts, STAYING_HOME, LEAVING_HOME } from "@/lib/plan/short";
import { firstScreen, REASSURANCE } from "@/lib/plan/nextSteps";
import { PERSONAS } from "./fixtures/personas";
import { PRINT_HOUSEHOLDS, LARGEST } from "./fixtures/largest";
import { buildPlan } from "./helpers/build";
import { pageTexts } from "./helpers/pdfText";

/** PR 7: the short plan is what prints by default; "Download the full plan" is the complete PDF. */
const pages = async (b: Buffer) => (await PDFDocument.load(b)).getPageCount();
const squash = (t: string) => t.replace(/\s+/g, " ");
const text = async (b: Buffer) => squash((await pageTexts(b)).join(" "));

describe("the short plan PDF", () => {
  it("is about 12 pages or fewer even for the largest household, and the full plan is still the complete one", async () => {
    for (const [name, a] of PRINT_HOUSEHOLDS) {
      const { document: doc } = await buildPlan(a);
      const short = await pages(await renderPlanPdf(doc));
      const full = await pages(await renderPlanPdf(doc, { full: true }));
      expect(short, `${name} short`).toBeLessThanOrEqual(12);
      expect(full, `${name} full`).toBeGreaterThan(short * 2);
    }
  }, 180_000);

  it("has the first 3, key amounts, contacts, staying home, leaving home, safety and the default-stage shopping list", async () => {
    const { document: doc } = await buildPlan(LARGEST);
    const t = await text(await renderPlanPdf(doc, { planUrl: "https://app.example/plan/abc" }));
    const sp = shortPlan(doc);
    expect(t).toContain(squash(REASSURANCE));
    for (const step of sp.first.items) expect(t).toContain(squash((step.title ?? step.text).slice(0, 40)));
    for (const st of sp.stats) expect(t).toContain(squash(st.label));
    expect(t).toContain("Contacts");
    expect(t).toContain("Out-of-area contact");
    expect(t).toContain("Vet"); // this household has pets
    expect(t).toContain("Staying home");
    expect(t).toContain("Leaving home");
    for (const s of [...sp.staying, ...sp.leaving]) expect(t, s.id).toContain(squash(s.title));
    expect(sp.staying.map((s) => s.id)).toEqual(STAYING_HOME.filter((id) => doc.sections.some((x) => x.id === id)));
    expect(sp.leaving.map((s) => s.id)).toEqual(LEAVING_HOME.filter((id) => doc.sections.some((x) => x.id === id)));
    expect(t).toContain("Safety");
    expect(safetyCallouts(doc).length).toBeGreaterThan(0);
    for (const c of safetyCallouts(doc)) expect(t).toContain(squash(c.title));
    // the short plan covers at most 2 weeks; this plan goes further (90 days), so one line says those items are in the full plan
    expect(sp.stages[0].key).toBe("w2");
    expect(sp.goFurther).toBe(true);
    expect(t).toContain("Shopping list: 2 weeks");
    expect(t).toContain("Your Go further items are in the full plan.");
    expect(t).not.toContain("Shopping list: 90 days");
    // what the household has but the short plan leaves out, by name
    expect(sp.omittedTitles).toEqual(expect.arrayContaining(["pets", "kids", "communications"]));
    expect(t).toContain("Also in your full plan: " + sp.omittedTitles.join(", ") + ".");
    // where the rest is
    expect(t).toContain("The full plan, with every section and the complete shopping list, is online");
    expect(t.replace(/ /g, "")).toContain("https://app.example/plan/abc"); // the address wraps in pieces
    // what is left to the full plan
    expect(t).not.toContain("Recommended gear");
    expect(t).not.toContain("Cost by phase");
  }, 120_000);

  it("never has a product link: no Amazon, no tracked Buy links, no affiliate disclosure", async () => {
    for (const [, a] of PRINT_HOUSEHOLDS) {
      const { document: doc } = await buildPlan(a);
      const raw = Buffer.from(await renderPlanPdf(doc)).toString("latin1");
      const t = await text(await renderPlanPdf(doc));
      expect(t).not.toMatch(/amazon|amzn|\/go\/|Affiliate disclosure/i);
      expect(raw).not.toMatch(/amazon|amzn/i);
    }
  }, 120_000);

  it("the shopping list follows the household's current stage; the plan's own list is the default, as on the dashboard", async () => {
    const { document: doc } = await buildPlan({ ...LARGEST, scenarioDays: 14 });
    const d3 = await text(await renderPlanPdf(doc, { stage: "d3" }));
    const w2 = await text(await renderPlanPdf(doc));
    expect(d3).toContain("Shopping list: 3 days");
    expect(w2).toContain("Shopping list: 2 weeks");
    // the other stage is one line, not a second table
    expect(d3).toMatch(/2 weeks\s*:\s*\d+ items, about\s*\$/);
    expect(w2).toMatch(/3 days\s*:\s*\d+ items, about\s*\$/);
    // the choice is saved with the plan's ticks
    expect(stageChoice({ "stage-d3": true }, doc.overview)).toBe("d3");
    expect(stageChoice({ "stage-far": true }, doc.overview)).toBe("w2"); // no Go further list in a 2-week plan
    // a plan that goes further defaults to its Go further list, like the dashboard
    const far = (await buildPlan(LARGEST)).document;
    // the short PDF covers at most 2 weeks, even with Go further saved or chosen, and says where the rest is; the full PDF is the complete plan
    for (const stage of [undefined, "far"] as const) {
      const t = await text(await renderPlanPdf(far, { stage }));
      expect(t).toContain("Shopping list: 2 weeks");
      expect(t).toContain("Your Go further items are in the full plan.");
    }
    expect(await text(await renderPlanPdf(doc))).not.toContain("Go further items");
    expect(stageChoice({}, far.overview)).toBe("far"); // the dashboard's default
    expect(stageChoice({ "stage-far": true }, far.overview)).toBe("far");
    expect(stageChoice({}, doc.overview)).toBe("w2");
    expect(stageChoice(undefined, doc.overview)).toBe("w2");
  }, 120_000);

  it("names only what applies: a household with no pets or kids is not told about them", async () => {
    const { document: doc } = await buildPlan({ ...LARGEST, pets: [], childrenAges: [], toddlerNeeds: [] });
    const sp = shortPlan(doc);
    expect(sp.omittedTitles).not.toContain("pets");
    expect(sp.omittedTitles).not.toContain("kids");
    expect(sp.omittedTitles).toContain("communications");
  }, 60_000);

  it("every persona's short plan is 12 pages or fewer and keeps the first-steps rules", async () => {
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan(p.a);
      const b = await renderPlanPdf(doc);
      expect(await pages(b), p.name).toBeLessThanOrEqual(12);
      const fs = firstScreen(doc);
      if (fs.items.length) expect(await text(b), p.name).toContain(squash(fs.title));
    }
  }, 240_000);
});

describe("the fridge checklist", () => {
  it("is still two pages, shows the current list, says the full plan is online, and has no product links", async () => {
    for (const [, a] of PRINT_HOUSEHOLDS) {
      const { document: doc } = await buildPlan(a);
      for (const stage of ["w2", "d3"] as const) {
        const b = await renderFridgeChecklist(doc, { stage, planUrl: "https://app.example/plan/abc" });
        expect(await pages(b)).toBe(2);
        const t = await text(b);
        expect(t).toContain(stage === "d3" ? "Your shopping list (3 days)" : "Your shopping list (2 weeks)");
        expect(t).toContain("The full plan is online");
        expect(t).not.toMatch(/amazon|amzn|\/go\//i);
      }
    }
  }, 180_000);
});
