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
type Gear = NonNullable<PlanDocument["overview"]>["gear"][number];
/**
 * A shopping-list line without the values that read the same when absent (the page treats a missing "later" as false, a missing
 * "have" as 0 and a missing "need" as the amount left to buy). Only the copy sent to the browser is trimmed.
 */
const slimLine = (g: Gear): Gear => {
  const { later, have, need, ...rest } = g;
  return { ...rest, ...(later ? { later } : {}), ...(have ? { have } : {}), ...(need !== undefined && need !== g.qty + (have ?? 0) ? { need } : {}) } as Gear;
};
/** A product row without what the page never reads (the category and the email flag are for the PDF and email, which read the stored plan). */
const slimProducts = (sec: Section): Section => ({
  ...sec,
  blocks: sec.blocks.map((b) =>
    b.type === "products"
      ? { ...b, items: b.items.map(({ category: _c, emailSafe: _e, later, ...rest }) => ({ ...rest, ...(later ? { later } : {}) }) as typeof b.items[number]) }
      : b,
  ),
});

export function docForWeb(doc: PlanDocument): PlanDocument {
  const sections = doc.sections.map(slimProducts);
  if (!doc.overview) return { ...doc, sections };
  const ov = doc.overview;
  return {
    ...doc,
    sections,
    overview: {
      ...ov,
      gear: ov.gear.map(slimLine),
      ...(ov.optional ? { optional: ov.optional.map(slimLine) } : {}),
      ...(ov.stages ? { stages: ov.stages.map((st) => ({ ...st, gear: st.gear.map(slimLine), ...(st.optional ? { optional: st.optional.map(slimLine) } : {}), ...(st.print ? { print: undefined } : {}) })) } : {}),
    },
  };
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
