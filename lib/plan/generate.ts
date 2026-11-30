import type Anthropic from "@anthropic-ai/sdk";
import { AnswersSchema, type Answers } from "@/lib/answers/schema";
import type { CatalogItem } from "@/lib/catalog/types";
import { computePlan, type ComputedPlan } from "@/lib/rules/engine";
import type { RuleConstants } from "@/lib/rules/constants";
import { lintDocument } from "@/lib/safety/linter";
import { writeSummaries } from "@/lib/llm/writer";
import { assembleDocument, buildDraft, gearLines, planTotals } from "./build";
import { LEAVING_HOME, shortBlocks, STAYING_HOME } from "./short";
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
    const horizons: [string, string, number][] = [["d3", "3 days", 3], ["w2", "2 weeks", 14], ...(answers.scenarioDays > 14 ? ([["far", `${answers.scenarioDays} days`, answers.scenarioDays]] as [string, string, number][]) : [])];
    let kit = computed.space;
    document.overview.stages = horizons.map(([key, label, days]) => {
      const cp = days === answers.scenarioDays ? computed : computePlan({ ...answers, scenarioDays: days as Answers["scenarioDays"] }, constants, catalog, opts.now);
      if (key === "d3") kit = cp.space;
      const gear = gearLines(cp);
      // A stage that is not the plan's own horizon gets its own header, key amounts and short sections, built by the rules for
      // that many days (template wording), so what the short plan, the fridge sheet and the email print matches the list they print.
      let print: NonNullable<NonNullable<typeof document.overview>["stages"]>[number]["print"];
      if (key !== "far" && days !== answers.scenarioDays) {
        const d2 = buildDraft(cp, constants);
        const doc2 = assembleDocument(cp, d2, Object.fromEntries(d2.sections.map((x) => [x.id, x.summaryTemplate])), "template");
        if (lintDocument(doc2).length) throw new Error(`Safety lint failed on the ${label} stage`);
        print = {
          subtitle: doc2.subtitle,
          stats: doc2.overview!.stats,
          sections: [...STAYING_HOME, ...LEAVING_HOME].flatMap((id) => doc2.sections.filter((x) => x.id === id)).map((x) => ({ ...x, blocks: shortBlocks(x.blocks, true) })),
        };
      }
      return { key, label, days, gear, ...planTotals(cp), ...(print ? { print } : {}) };
    });
    document.overview.space = { fullCuFt: computed.space.totalCuFt, kitCuFt: kit.totalCuFt, containers: computed.space.containers, containerGal: computed.space.containerGal, buckets: computed.space.buckets, kitContainers: computed.space.containerGal ? Math.ceil(kit.waterGal / computed.space.containerGal) : 0, kitBuckets: kit.buckets };
  }
  const violations = lintDocument(document);
  if (violations.length) throw new Error(`Safety lint failed on template output: ${JSON.stringify(violations.slice(0, 3))}`);
  return { computed, document, llm };
}
