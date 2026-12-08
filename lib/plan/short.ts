import type { Block, Overview, PlanDocument, Section } from "./document";
import { firstScreen } from "./nextSteps";

/**
 * The short plan (PR 7): what the PDF prints by default and what the email carries. The complete plan stays online
 * ("Download the full plan" is the complete PDF). One selector, so the PDF and the email can't drift apart.
 *   first 3 · key amounts · contacts (the PDF's fill-in page) · staying home · leaving home · safety · shopping list
 * Nothing here is new advice: every line is a block of the plan itself, chosen, never reworded.
 */

/** The stages, and which one is "current" (the household's choice on the dashboard; the plan's own 2 weeks by default). */
export type StageKey = "d3" | "w2" | "far";
export const STAGE_CHECK_PREFIX = "stage-";
export const defaultStage = (overview?: Overview): StageKey => {
  const stages = overview?.stages ?? [];
  // The plan's own horizon: the stage with no per-stage data of its own (Go further, else 2 weeks, else 3 days for an old 3-day plan).
  const own = (["far", "w2", "d3"] as const).find((k) => stages.some((s) => s.key === k && !s.print));
  return own && stages.some((s) => s.print) ? own : stages.some((s) => s.key === "far") ? "far" : "w2";
};
/** The dashboard keeps the choice in the plan's saved ticks as stage-d3 / stage-w2 / stage-far (no migration needed). */
export function stageChoice(checks: Record<string, boolean> | undefined, overview?: Overview): StageKey {
  const stages = overview?.stages ?? [];
  const picked = (["d3", "w2", "far"] as const).find((k) => checks?.[`${STAGE_CHECK_PREFIX}${k}`] && stages.some((s) => s.key === k));
  // No choice yet: the plan's own list, as on the dashboard (2 weeks, or the Go further list when the plan has one).
  return picked ?? defaultStage(overview);
}

/** Sections printed under "Staying home" and "Leaving home", in order. Anything else is in the full plan, online. */
export const STAYING_HOME = ["day0", "water", "food", "heat", "power", "firstaid"] as const;
export const LEAVING_HOME = ["leaving-home", "evacuation"] as const;

/** At most this many steps of a checklist print; the rest is online. */
const MAX_STEPS = 7;

/** The blocks of a section that print: its text, if/then rules, the first steps and (with DIY_TIPS_ENABLED) its tips box. Tables, product lists and callouts do not (safety has its own page). */
export function shortBlocks(blocks: Block[], diyTips = false, maxSteps = MAX_STEPS): Block[] {
  const out: Block[] = [];
  let checklists = 0;
  for (const b of blocks) {
    if (b.type === "paragraph" || b.type === "ifthen" || (b.type === "tips" && diyTips)) out.push(b);
    else if (b.type === "checklist" && checklists++ < 2) {
      out.push({ ...b, items: b.items.slice(0, maxSteps) });
      if (b.items.length > maxSteps) out.push({ type: "paragraph", text: `+${b.items.length - maxSteps} more in your full plan` });
    }
  }
  return out;
}

/** Every safety callout in the plan, once each (by title): the carbon monoxide rule, no fuel-burning gear indoors, and so on. */
export function safetyCallouts(doc: PlanDocument): Extract<Block, { type: "callout" }>[] {
  const seen = new Set<string>();
  const out: Extract<Block, { type: "callout" }>[] = [];
  for (const s of doc.sections)
    for (const b of s.blocks)
      if (b.type === "callout" && b.tone === "danger" && !seen.has(b.title)) {
        seen.add(b.title);
        out.push(b);
      }
  return out;
}

export interface ShortPlan {
  /** The header's subtitle for the printed stage (its own horizon; "Go further in your full plan" when the plan goes further). */
  subtitle: string;
  first: ReturnType<typeof firstScreen>;
  stats: Overview["stats"];
  staying: Section[];
  leaving: Section[];
  safety: ReturnType<typeof safetyCallouts>;
  /** The default stages (3 days, 2 weeks, and Go further when the plan has it), with the current one first. */
  stages: NonNullable<Overview["stages"]>;
  current: StageKey;
  /** Sections left out of the print, for the "the rest is online" line. */
  omitted: number;
  /** What the print leaves to the full plan that applies to this household (sections it has), by name, for the "also in your full plan" line. */
  omittedTitles: string[];
  /** The plan goes further than 2 weeks (Go further): the short plan covers at most 2 weeks, so those items are in the full plan. */
  goFurther: boolean;
}

export function shortPlan(doc: PlanDocument, current: StageKey = defaultStage(doc.overview)): ShortPlan {
  const byId = new Map(doc.sections.map((s) => [s.id, s]));
  const pick = (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((s): s is Section => !!s);
  const stages = doc.overview?.stages ?? [];
  // The short plan covers at most 2 weeks: a Go further list is in the full plan.
  const shown = stages.filter((x) => x.key !== "far");
  const cur = shown.find((x) => x.key === current) ?? shown.find((x) => x.key === "w2");
  // The printed stage's own amounts, header and sections when it is not the plan's horizon; the plan itself when it is.
  const own = cur?.print;
  const fromPrint = (ids: readonly string[]) => (own ? ids.flatMap((id) => own.sections.filter((x) => x.id === id)) : pick(ids));
  const staying = fromPrint(STAYING_HOME);
  const leaving = fromPrint(LEAVING_HOME);
  const goFurther = stages.some((x) => x.key === "far");
  return {
    subtitle: `${own?.subtitle ?? doc.subtitle}${goFurther ? " · Go further in your full plan" : ""}`,
    first: firstScreen(doc),
    stats: own?.stats ?? doc.overview?.stats ?? [],
    staying,
    leaving,
    safety: safetyCallouts(doc),
    // The printed list, and only shorter ones beside it: nothing printed shows a horizon longer than the printed stage.
    stages: cur ? [cur, ...shown.filter((x) => x.key !== cur.key && x.days < cur.days)] : shown,
    current: (cur?.key as StageKey) ?? "w2",
    omitted: doc.sections.length - staying.length - leaving.length,
    omittedTitles: doc.sections.filter((x) => !PRINTED.has(x.id)).map((x) => OMITTED_NAME[x.id] ?? x.title.toLowerCase()),
    goFurther,
  };
}

/** Sections the short plan prints or replaces (the first 3, key amounts and shopping list stand in for these). Everything else that the household has is "also in your full plan". */
const PRINTED = new Set<string>([...STAYING_HOME, ...LEAVING_HOME, "priorities", "snapshot", "gear", "budget"]);
const OMITTED_NAME: Record<string, string> = {
  hazards: "your area's hazards",
  cooking: "cooking",
  sanitation: "sanitation",
  comms: "communications",
  security: "home security",
  neighbors: "your neighbors",
  skills: "skills worth learning",
  kids: "kids",
  pets: "pets",
  "getting-around": "getting around",
  maintenance: "maintenance",
};
export const alsoInFullPlan = (titles: string[]) => (titles.length ? `Also in your full plan: ${titles.join(", ")}.` : "");
export const GO_FURTHER_LINE = "Your Go further items are in the full plan.";

/** The one line that says where the rest is. */
export const FULL_PLAN_LINE = "This is your short plan. The full plan, with every section and the complete shopping list, is online";
