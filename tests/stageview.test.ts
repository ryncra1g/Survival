import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanView } from "@/components/PlanView";
import { LABELS } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { assembleDocument, buildDraft } from "@/lib/plan/build";
import { docForStage } from "@/lib/plan/stage";
import { defaultStage, stageChoice } from "@/lib/plan/short";
import { computePlan } from "@/lib/rules/engine";
import { PERSONAS } from "./fixtures/personas";
import { PRINT_HOUSEHOLDS } from "./fixtures/largest";
import { buildPlan, TEST_CONSTANTS, TEST_NOW } from "./helpers/build";

/**
 * The stage filter (3 days / 2 weeks / Go further) changes the section text too: every amount and day count on the dashboard is
 * the engine's amount for the selected stage (the same per-stage data the short PDF, the fridge sheet and the email print), and
 * no card mentions a longer horizon than the one selected.
 */
const households = [...PERSONAS.map((p) => [p.name, p.a] as const), ...PRINT_HOUSEHOLDS];
const DAYS = { d3: 3, w2: 14 } as const;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
// A horizon longer than the selected one. ("a 90-day supply" of a medicine and the 30-day wait on a flood policy are not plan horizons.)
const tooLong = (days: number) => (days === 3 ? /\b(14|30|90)[ -]days?\b(?! (supply|wait))|\b2[ -]weeks?\b/i : days === 14 ? /\b(30|90)[ -]days?\b(?! (supply|wait))/i : /\b(?:91|[1-9]\d{2,})[ -]days?\b/i);

/** What the engine says for a household at a horizon: the plan's header, key amounts and every section. */
function engineDoc(a: Parameters<typeof computePlan>[0], days: number) {
  const cp = computePlan({ ...a, scenarioDays: days as 3 | 14 | 30 | 90 }, TEST_CONSTANTS, SEED_CATALOG, TEST_NOW);
  const draft = buildDraft(cp, TEST_CONSTANTS);
  return assembleDocument(cp, draft, Object.fromEntries(draft.sections.map((s) => [s.id, s.summaryTemplate])), "template");
}

describe("the selected stage's amounts and day counts on the dashboard", () => {
  it("for every persona and every stage, the header, key amounts and every section are the engine's for that stage", async () => {
    for (const [name, a] of households) {
      const { document: doc } = await buildPlan(a);
      const stages = (doc.overview?.stages ?? []).map((s) => s.key as "d3" | "w2" | "far");
      expect(stages.length, name).toBeGreaterThanOrEqual(2);
      for (const key of stages) {
        const days = key === "far" ? doc.overview!.stages!.find((s) => s.key === "far")!.days : DAYS[key];
        const why = `${name} / ${key}`;
        const view = docForStage(doc, key);
        const want = engineDoc(a as never, days);
        expect(view.subtitle, why).toBe(want.subtitle);
        expect(view.subtitle, why).toContain(LABELS.scenarioDays[days]);
        expect(view.overview!.stats, `${why}: key amounts`).toEqual(want.overview!.stats);
        expect(view.sections.map((s) => s.id), `${why}: sections`).toEqual(want.sections.map((s) => s.id));
        for (const s of want.sections) expect(view.sections.find((x) => x.id === s.id), `${why}: ${s.id}`).toEqual(s);
      }
    }
  }, 600_000);

  it("what is rendered shows each card's key amount for the stage, and no card mentions a longer horizon", async () => {
    for (const [name, a] of households) {
      const { document: doc } = await buildPlan(a);
      for (const stage of (doc.overview?.stages ?? []).map((s) => s.key as "d3" | "w2" | "far")) {
        const days = stage === "far" ? doc.overview!.stages!.find((s) => s.key === "far")!.days : DAYS[stage];
        const view = docForStage(doc, stage);
        const html = renderToStaticMarkup(createElement(PlanView, { doc: view, planId: "x" }));
        const shown = text(html);
        const why = `${name} / ${stage}`;
        for (const s of view.sections) if (s.key) expect(shown, `${why}: ${s.id} shows ${s.key.value}`).toContain(s.key.value);
        for (const st of view.overview!.stats) expect(shown, `${why}: ${st.label}`).toContain(st.value);
        const m = shown.match(tooLong(days));
        expect(m, `${why}: mentions a longer horizon: …${m ? shown.slice(Math.max(0, m.index! - 60), m.index! + 40) : ""}…`).toBeNull();
      }
    }
  }, 900_000);

  it("a stage that is the plan's own horizon is the stored plan itself, and an unknown stage changes nothing", async () => {
    const { document: doc } = await buildPlan(PERSONAS[0].a);
    const own = doc.overview!.stages!.find((s) => !s.print)!;
    expect(docForStage(doc, own.key as "w2")).toBe(doc);
    const old = { ...doc, overview: { ...doc.overview!, stages: doc.overview!.stages!.map((s) => ({ ...s, print: undefined })) } };
    expect(docForStage(old, "d3")).toBe(old); // a plan saved without per-stage data shows its own horizon
  });

  it("with no choice saved, the page shows the plan's own horizon, including an older 3-day plan", async () => {
    for (const days of [3, 14, 30]) {
      const { document: doc } = await buildPlan({ ...PERSONAS[0].a, scenarioDays: days });
      const key = stageChoice({}, doc.overview);
      expect(key, `${days} days`).toBe(days === 3 ? "d3" : days === 14 ? "w2" : "far");
      expect(docForStage(doc, key), `${days} days`).toBe(doc);
      expect(defaultStage(doc.overview)).toBe(key);
    }
  }, 120_000);
});
