import fs from "node:fs";
import { generatePlan } from "@/lib/plan/generate";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { SAMPLE_HOUSEHOLD } from "@/lib/plan/sample";
import { SOLO, LARGEST } from "../tests/fixtures/largest";

/**
 * Report: every item in each household's 3-day list, with where it sits in the 2-week and Go further lists, its price range and
 * the rule that puts it there (catalog phase, tier, tags and quantity rule). Writes markdown to the path given.
 *   npx tsx scripts/stage-report.ts <out.md>
 */
const out = process.argv[2] || "stage-report.md";
const usd = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
const range = (lo: number, hi: number) => `${usd(lo)}–${usd(hi)}`;

(async () => {
  const lines: string[] = [];
  for (const [name, a] of [["Sample household", SAMPLE_HOUSEHOLD], ["Solo", SOLO], ["Largest", LARGEST]] as const) {
    const { document: doc } = await generatePlan(a, { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "x-20" } }, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const stages = doc.overview!.stages!;
    const by = (k: string) => stages.find((s) => s.key === k);
    lines.push(`## ${name}`, "");
    lines.push("| Stage | Items | Total |", "|---|---|---|");
    for (const s of stages) lines.push(`| ${s.label} | ${s.gear.length} | ${range(s.totalLow, s.totalHigh)} |`);
    lines.push("");
    const d3 = by("d3")!;
    const w2 = by("w2")!;
    const far = by("far");
    const cat = new Map(SEED_CATALOG.map((c) => [c.id, c]));
    lines.push(`3-day list, ${d3.gear.length} items (${d3.gear.filter((g) => g.later).length} of them marked "later" by the budget):`, "");
    lines.push("| Item | Qty 3d / 2w / far | Line price (3-day qty) | Phase | Tier | Rule (tags · qty rule) |", "|---|---|---|---|---|---|");
    let sum = 0;
    for (const g of d3.gear) {
      const c = cat.get(g.itemId);
      const q2 = w2.gear.find((x) => x.itemId === g.itemId)?.qty ?? "–";
      const qf = far ? (far.gear.find((x) => x.itemId === g.itemId)?.qty ?? "–") : "n/a";
      sum += g.high;
      lines.push(`| ${g.name}${g.later ? " (later)" : ""} | ${g.qty} / ${q2} / ${qf} | ${range(g.low, g.high)} | ${g.phase} | ${c?.tier ?? "?"} | ${c ? `${c.tags.join(", ") || "no tags"} · qty ${c.qty}${c.group ? ` · slot ${c.group}/${c.level}` : ""}` : "?"} |`);
    }
    lines.push("");
    // Items that appear in a longer list but not the 3-day list
    const ids = new Set(d3.gear.map((g) => g.itemId));
    const only = (s: typeof w2) => s.gear.filter((g) => !ids.has(g.itemId));
    lines.push(`In the 2-week list but not the 3-day list: ${only(w2).map((g) => `${g.name} (${range(g.low, g.high)})`).join("; ") || "none"}.`, "");
    if (far) lines.push(`In Go further but not the 3-day list: ${only(far).map((g) => `${g.name} (${range(g.low, g.high)})`).join("; ") || "none"}.`, "");
    void sum;
  }
  fs.writeFileSync(out, lines.join("\n"));
  console.log("wrote", out);
})();
