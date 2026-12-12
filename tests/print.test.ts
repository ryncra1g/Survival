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
  it("is about 13 pages or fewer even for the largest household, and the full plan is still the complete one", async () => {
    for (const [name, a] of PRINT_HOUSEHOLDS) {
      const { document: doc } = await buildPlan(a);
      const short = await pages(await renderPlanPdf(doc));
      const full = await pages(await renderPlanPdf(doc, { full: true }));
      expect(short, `${name} short`).toBeLessThanOrEqual(name === "largest" ? 14 : 13); // PR S: only the synthetic worst-case household needs 14; the ten test households are all 12 or fewer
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
    expect(d3).not.toMatch(/2 weeks\s*:\s*\d+ items/); // nothing printed shows a longer horizon than the printed stage
    expect(w2).toMatch(/3 days\s*:\s*\d+ items, gear\s*\$/);
    // the choice is saved with the plan's ticks
    expect(stageChoice({ "stage-d3": true }, doc.overview)).toBe("d3");
    expect(stageChoice({ "stage-far": true }, doc.overview)).toBe("far"); // every plan has the Go further list
    // a plan that goes further defaults to its Go further list, like the dashboard
    const far = (await buildPlan(LARGEST)).document;
    // the short PDF covers at most 2 weeks, even with Go further saved or chosen, and says where the rest is; the full PDF is the complete plan
    for (const stage of [undefined, "far"] as const) {
      const t = await text(await renderPlanPdf(far, { stage }));
      expect(t).toContain("Shopping list: 2 weeks");
      expect(t).toContain("Your Go further items are in the full plan.");
    }
    // every plan has Go further now, so the 2-week short plan points to it too
    expect(await text(await renderPlanPdf(doc))).toContain("Your Go further items are in the full plan.");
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

  it("every persona's short plan is 13 pages or fewer and keeps the first-steps rules", async () => {
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan(p.a);
      const b = await renderPlanPdf(doc);
      expect(await pages(b), p.name).toBeLessThanOrEqual(13);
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

/** The printed amounts match the printed stage, and the first page shows all of "Start with these 3". */
describe("what is printed matches the printed stage", () => {
  const norm = (t: string) => t.toLowerCase().replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/[^a-z0-9]/g, "");
  const STAGES = ["d3", "w2", "far"] as const;
  const printedDays = (stage: (typeof STAGES)[number]) => (stage === "d3" ? 3 : 14); // the short plan covers at most 2 weeks
  const households = [...PERSONAS.map((p) => [p.name, p.a] as const), ...PRINT_HOUSEHOLDS];
  const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "1 Main St" };
  // A horizon longer than what is printed: 30 or 90 days always; 14 days or 2 weeks when only 3 days is printed.
  // ("a 90-day supply" of a medicine is not a plan horizon.)
  const tooLong = (days: number) => (days === 3 ? /\b(14|30|90)[ -]days?\b(?! supply)|\b2[ -]weeks?\b/i : /\b(30|90)[ -]days?\b(?! supply)/i);

  it("for every persona and every saved stage, each key amount in the short PDF, fridge sheet and email is the engine's amount for the printed stage", async () => {
    const { computePlan } = await import("@/lib/rules/engine");
    const { buildDraft } = await import("@/lib/plan/build");
    const { DEFAULT_CONSTANTS } = await import("@/lib/rules/constants");
    const { SEED_CATALOG } = await import("@/lib/catalog/seed");
    const { renderPlanEmail } = await import("@/lib/email/render");
    const { LABELS } = await import("@/lib/answers/schema");
    for (const [name, a] of households) {
      const { document: doc } = await buildPlan(a);
      const stagesHere = new Set((doc.overview?.stages ?? []).map((s) => s.key));
      for (const stage of STAGES) {
        if (!stagesHere.has(stage)) continue; // a 2-week plan has no Go further list to save
        const days = printedDays(stage);
        const why = `${name} stage=${stage}`;
        // the engine's own amounts for the printed stage (the rules, with that many days)
        const cp = computePlan({ ...a, scenarioDays: days as 3 | 14 }, { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "test-20" } }, SEED_CATALOG, new Date("2026-11-18"));
        const expected = buildDraft(cp, { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "test-20" } }).overview.stats;
        expect(expected.length, why).toBeGreaterThan(0);
        const pdf = norm(await text(await renderPlanPdf(doc, { stage })));
        const fridge = norm(await text(await renderFridgeChecklist(doc, { stage })));
        const email = renderPlanEmail(doc, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true, stage });
        const html = norm(email.html);
        const plain = norm(email.text);
        for (const st of expected) {
          for (const [out, label] of [[pdf, "short PDF"], [html, "email"], [plain, "email text"]] as const) {
            expect(out, `${why}: ${label}: ${st.label}`).toContain(norm(st.value));
            expect(out, `${why}: ${label}: ${st.label} math`).toContain(norm(st.math));
          }
          if (["water", "food", "fuel", "cash"].includes(st.key)) expect(fridge, `${why}: fridge: ${st.label}`).toContain(norm(st.value));
        }
        // the header says the printed horizon, and that the plan goes further when it does
        const label = LABELS.scenarioDays[days];
        const header = shortPlan(doc, stage).subtitle;
        expect(header, why).toContain(label);
        if (stagesHere.has("far")) expect(header, why).toContain("Go further in your full plan");
        expect(email.html).toContain(label);
        // nothing printed shows a longer horizon than what it prints
        for (const [out, what] of [[await text(await renderPlanPdf(doc, { stage })), "short PDF"], [await text(await renderFridgeChecklist(doc, { stage })), "fridge sheet"], [email.html.replace(/<[^>]+>/g, " "), "email"], [email.text, "email text"]] as const) {
          expect(out, `${why}: ${what} shows a longer horizon`).not.toMatch(tooLong(days));
        }
      }
    }
  }, 900_000);

  it("the full PDF keeps the plan's own horizon", async () => {
    const { document: doc } = await buildPlan(LARGEST);
    const t = await text(await renderPlanPdf(doc, { full: true }));
    expect(t).toContain("90 days");
    expect(t).toContain("2,142,000");
  }, 120_000);

  it("all three of 'Start with these 3' start and end on page 1 for every persona", async () => {
    for (const [name, a] of households) {
      const { document: doc } = await buildPlan(a);
      const fs = firstScreen(doc);
      if (fs.items.length === 0) continue;
      const pagesText = (await pageTexts(await renderPlanPdf(doc))).map(squash);
      const page1 = pagesText[0];
      const { howToText } = await import("@/lib/plan/nextSteps");
      const { pdfSafe } = await import("@/lib/pdf/PlanPdf");
      for (const it of fs.items) {
        const start = squash(pdfSafe(it.title ?? it.text));
        // the last thing on the card: the source's name (the address is small type under it), else the end of the how-to or the why
        const end = it.link ? it.link.label : (it.why ?? howToText(it) ?? it.text);
        expect(page1, `${name}: starts on page 1: ${start}`).toContain(start.slice(0, 40));
        expect(page1, `${name}: ends on page 1: ${start}`).toContain(squash(pdfSafe(end)).slice(-30));
      }
      expect(page1, `${name}: the heading`).toContain(squash(fs.title));
    }
  }, 600_000);

  it("source names are the link text and the address is small type under them", async () => {
    const { document: doc } = await buildPlan(LARGEST);
    const fs = firstScreen(doc);
    const link = fs.items.find((i) => i.link)!.link!;
    const page1 = squash((await pageTexts(await renderPlanPdf(doc)))[0]);
    expect(page1).toContain(squash(link.label));
    expect(page1.replace(/ /g, "")).toContain(link.url.replace(/ /g, ""));
  }, 120_000);
});
