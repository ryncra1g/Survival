import type { PlanDocument, Section } from "./document";
import { type StageKey } from "./short";

/**
 * The plan as the selected stage shows it (3 days, 2 weeks, or Go further). The plan's own horizon is the stored plan itself;
 * any other stage uses its own header, key amounts and sections, built by the rules for that many days when the plan was made
 * (`overview.stages[].print`, the same data the short PDF, the fridge sheet and the email print). Nothing is reworded here: every
 * amount and day count on screen is the engine's amount for the stage.
 */
/**
 * The plan as the web page sends it to the browser. The other stages' printed versions (`overview.stages[].print`: the short PDF,
 * fridge sheet and email data) are only used on the server, and were about two thirds of what the page sent. Nothing stored or
 * printed changes: the PDF, sheet and email read the stored plan. Do not call `defaultStage` on this copy (it reads `print`).
 */
export function docForWeb(doc: PlanDocument): PlanDocument {
  if (!doc.overview?.stages) return doc;
  return { ...doc, overview: { ...doc.overview, stages: doc.overview.stages.map((s) => (s.print ? { ...s, print: undefined } : s)) } };
}

export function docForStage(doc: PlanDocument, stage: StageKey): PlanDocument {
  const p = doc.overview?.stages?.find((s) => s.key === stage)?.print;
  if (!p || !doc.overview) return doc;
  const byId = new Map<string, Section>(p.sections.map((s) => [s.id, s]));
  const used = new Set<string>();
  const sections = doc.sections.map((s) => {
    const mine = byId.get(s.id);
    if (mine) used.add(s.id);
    return mine ?? s;
  });
  for (const s of p.sections) if (!used.has(s.id)) sections.push(s);
  // The stage's own list totals too, so every total on screen (Compare, the overview, the card) is the selected list's.
  const st = doc.overview.stages!.find((s) => s.key === stage)!;
  const budget = doc.overview.budget ? { ...doc.overview.budget, totalLow: st.totalLow, totalHigh: st.totalHigh, suppliesCost: st.suppliesCost } : undefined;
  return { ...doc, subtitle: p.subtitle, sections, overview: { ...doc.overview, stats: p.stats, ...(budget ? { budget } : {}) } };
}
