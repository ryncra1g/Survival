import type Anthropic from "@anthropic-ai/sdk";
import { AnswersSchema, type Answers } from "@/lib/answers/schema";
import type { CatalogItem } from "@/lib/catalog/types";
import { computePlan, type ComputedPlan } from "@/lib/rules/engine";
import { GO_FURTHER_DAYS, type RuleConstants } from "@/lib/rules/constants";
import { lintDocument } from "@/lib/safety/linter";
import { writeSummaries } from "@/lib/llm/writer";
import { assembleDocument, buildDraft, gearLines, optionalLines, planTotals } from "./build";
import type { PlanDocument } from "./document";
import type { OnStage } from "./stages";
import { lookupZip } from "@/lib/zip/profile";

export interface GeneratedPlan {
  computed: ComputedPlan;
  document: PlanDocument;
  llm: { attempts: number; rejected: { id: string; reason: string }[] };
}

/**
 * Full pipeline: validate answers → rules → draft → (LLM summaries) → assemble → lint.
 * If the final document fails the linter for any reason, the template version is used;
 * if even that fails, we throw (this is a bug and must never ship).
 */
export async function generatePlan(
  rawAnswers: unknown,
  constants: RuleConstants,
  catalog: CatalogItem[],
  opts: { now?: Date; useLlm?: boolean; client?: Anthropic; onStage?: OnStage } = {},
): Promise<GeneratedPlan> {
  const answers: Answers = AnswersSchema.parse(rawAnswers);
  lookupZip(answers.zip);
  await opts.onStage?.("hazards");
  const computed = computePlan(answers, constants, catalog, opts.now);
  await opts.onStage?.("quantities");
  const draft = buildDraft(computed, constants);
  const templateSummaries = Object.fromEntries(draft.sections.map((s) => [s.id, s.summaryTemplate]));

  let summaries = templateSummaries;
  let writer: "template" | "llm" = "template";
  let llm: GeneratedPlan["llm"] = { attempts: 0, rejected: [] };
  if (opts.useLlm !== false) {
    const r = await writeSummaries(computed, draft, { client: opts.client });
    summaries = r.summaries;
    writer = r.writer;
    llm = { attempts: r.attempts, rejected: r.rejected };
  }

  let document = assembleDocument(computed, draft, summaries, writer);
  if (lintDocument(document).length) {
    console.error("[safety] LLM document failed lint; using templates", lintDocument(document).slice(0, 3));
    document = assembleDocument(computed, draft, templateSummaries, "template");
  }
  // Stages: the whole shopping list for 3 days and for 2 weeks (each from the same rules, with that many days), and for
  // the optional Go further horizon when the plan has one. Each stage includes everything in the one before it.
  if (document.overview) {
    // Every plan has all three lists. Go further is 90 days, unless an older saved answer says 30 (kept).
    const farDays = answers.scenarioDays > 14 ? answers.scenarioDays : GO_FURTHER_DAYS;
    const horizons: [string, string, number][] = [["d3", "3 days", 3], ["w2", "2 weeks", 14], ["far", `${farDays} days`, farDays]];
    let kit = computed.space;
    // Go further stores only the sections that differ from the plan's own (docForStage fills the rest from the plan). Trimming more
    // would show the plan's amounts under a Go further heading (tests/stageview.test.ts catches that). Compared template to
    // template, so a reworded summary doesn't count as a difference.
    let baseSections: Map<string, string> | undefined;
    const sameAsPlan = (s: { id: string }) => {
      if (!baseSections) {
        const d0 = buildDraft(computed, constants);
        baseSections = new Map(assembleDocument(computed, d0, Object.fromEntries(d0.sections.map((x) => [x.id, x.summaryTemplate])), "template").sections.map((x) => [x.id, JSON.stringify(x)]));
      }
      return baseSections.get(s.id) === JSON.stringify(s);
    };
    document.overview.stages = horizons.map(([key, label, days]) => {
      const cp = days === answers.scenarioDays ? computed : computePlan({ ...answers, scenarioDays: days as Answers["scenarioDays"] }, constants, catalog, opts.now);
      if (key === "d3") kit = cp.space;
      const gear = gearLines(cp);
      const optional = optionalLines(cp);
      // A stage that is not the plan's own horizon gets its own header, key amounts and short sections, built by the rules for
      // that many days (template wording), so what the short plan, the fridge sheet and the email print matches the list they print.
      let print: NonNullable<NonNullable<typeof document.overview>["stages"]>[number]["print"];
      // (Only the plan's own horizon has no `print`: defaultStage in lib/plan/short.ts relies on it.)
      if (days !== answers.scenarioDays) {
        const d2 = buildDraft(cp, constants);
        const doc2 = assembleDocument(cp, d2, Object.fromEntries(d2.sections.map((x) => [x.id, x.summaryTemplate])), "template");
        if (lintDocument(doc2).length) throw new Error(`Safety lint failed on the ${label} stage`);
        print = {
          subtitle: doc2.subtitle,
          stats: doc2.overview!.stats,
          sections: key === "far" ? doc2.sections.filter((s) => !sameAsPlan(s)) : doc2.sections,
        };
      }
      return { key, label, days, gear, ...(optional.length ? { optional } : {}), ...planTotals(cp), ...(print ? { print } : {}) };
    });
    document.overview.space = { fullCuFt: computed.space.totalCuFt, kitCuFt: kit.totalCuFt, containers: computed.space.containers, containerGal: computed.space.containerGal, buckets: computed.space.buckets, kitContainers: computed.space.containerGal ? Math.ceil(kit.waterGal / computed.space.containerGal) : 0, kitBuckets: kit.buckets };
  }
  const violations = lintDocument(document);
  if (violations.length) throw new Error(`Safety lint failed on template output: ${JSON.stringify(violations.slice(0, 3))}`);
  return { computed, document, llm };
}
