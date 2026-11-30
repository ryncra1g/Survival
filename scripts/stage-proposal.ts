import fs from "node:fs";
import { generatePlan } from "@/lib/plan/generate";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { SAMPLE_HOUSEHOLD } from "@/lib/plan/sample";
import { SOLO, LARGEST } from "../tests/fixtures/largest";

/**
 * Proposal (not applied): the smallest list each catalog item belongs to. d3 = needed from day 1 whatever the length;
 * w2 = for outages of up to 2 weeks (bigger gear); far = Go further only. Totals here are the current lists filtered by this tag
 * (an approximation: the engine would also re-run its budget order on the smaller lists).
 *   npx tsx scripts/stage-proposal.ts <out.md>
 */
const D3 = "co-alarm water-jug water-gallons water-compact-brick-basic water-compact-brick water-bricks tub-bladder bleach water-tablets lights batteries radio first-aid extinguisher thermometers power-bank home-kit-tote toilet-kit buddy-heater propane-1lb sleep-system pipe-insulation med-battery quake-kit quake-bedside smoke-masks mobility-kit flood-kit pet-kit morale-kit docs-pouch go-bag-basic go-bag vehicle-kit-basic vehicle-kit bike-kit fans-cooling frs-radios".split(" ");
const W2 = "generator-small generator-dual gen-cord gas-cans propane-20 inlet-interlock camp-stove coolers firewood window-protection sump-backup power-station power-station-small power-station-house well-switch water-drum gmrs tent tarp-shelter raw-land-water go-bag-kit sat-messenger vehicle-kit-premium".split(" ");
const FAR = "generator-standby generator-dual-NONE power-station-large power-station-house-large solar-panel food-freeze-dried storage-kit filter-spare filter-basic filter-gravity filter-gravity-bag canvas-tent raw-land-cabin".split(" ");
const stageOf = (id: string): "d3" | "w2" | "far" | "?" => (D3.includes(id) ? "d3" : W2.includes(id) ? "w2" : FAR.includes(id) ? "far" : "?");
export { stageOf };

const usd = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
const range = (lo: number, hi: number) => `${usd(lo)}–${usd(hi)}`;
const out = process.argv[2] || "stage-proposal.md";

(async () => {
  const L: string[] = [];
  const unmapped = new Set<string>();
  for (const [name, a] of [["Sample household", SAMPLE_HOUSEHOLD], ["Solo", SOLO], ["Largest", LARGEST]] as const) {
    const { document: doc } = await generatePlan(a, { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "x-20" } }, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const st = doc.overview!.stages!;
    const get = (k: string) => st.find((s) => s.key === k)!;
    const sum = (g: { low: number; high: number }[]) => [g.reduce((t, x) => t + x.low, 0), g.reduce((t, x) => t + x.high, 0)] as const;
    L.push(`## ${name}`, "", "| List | Now: items | Now: total | Proposed: items | Proposed: total |", "|---|---|---|---|---|");
    const rank = { d3: 0, w2: 1, far: 2, "?": 3 } as const;
    for (const [key, label] of [["d3", "3 days"], ["w2", "2 weeks"], ["far", "Go further"]] as const) {
      const s = st.find((x) => x.key === key);
      if (!s) continue;
      const keep = s.gear.filter((g) => { const t = stageOf(g.itemId); if (t === "?") unmapped.add(g.itemId); return rank[t] <= rank[key]; });
      // Totals include the consumables (food, sanitation…), which stay: so new total = now total minus the gear lines that move out.
      const gone = s.gear.filter((g) => !g.later && !keep.includes(g));
      const [gl, gh] = sum(gone);
      L.push(`| ${label} | ${s.gear.length} | ${range(s.totalLow, s.totalHigh)} | ${keep.length} | ${range(s.totalLow - gl, s.totalHigh - gh)} |`);
    }
    const d3 = get("d3");
    const moved = d3.gear.filter((g) => stageOf(g.itemId) !== "d3");
    L.push("", `Moves out of the 3-day list (${moved.length} items):`, "", "| Item | Now in | Proposed | Price (3-day qty) |", "|---|---|---|---|");
    for (const g of moved) L.push(`| ${g.name} | 3 days | ${stageOf(g.itemId) === "w2" ? "2 weeks" : "Go further"} | ${range(g.low, g.high)} |`);
    L.push("", "Stays in the 3-day list:", "", d3.gear.filter((g) => stageOf(g.itemId) === "d3").map((g) => `${g.name} (${range(g.low, g.high)})`).join("; "), "");
  }
  if (unmapped.size) L.push(`UNMAPPED: ${[...unmapped].join(", ")}`);
  fs.writeFileSync(out, L.join("\n"));
  console.log("wrote", out, unmapped.size ? `unmapped: ${[...unmapped].join(",")}` : "all mapped");
})();
