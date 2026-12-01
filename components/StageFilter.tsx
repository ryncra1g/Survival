"use client";
import { useContext } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { useChecks } from "./ChecksContext";
import { useLive, type LiveState } from "./useLiveOwned";
import { usdRange } from "@/lib/plan/format";
import { GRID_LINE } from "@/lib/plan/grid";
import type { Overview } from "@/lib/plan/document";

/**
 * The household's current list: 3 days, 2 weeks, or Go further. The choice is saved with the plan's ticks (stage-d3 / stage-w2 /
 * stage-far), so the shopping list, the PDF, the fridge sheet and the email use the same one. Derived from the ticks, so every
 * copy of the filter (one at the top of each section) agrees.
 */
export function useStageChoice() {
  const { checks, toggle, afterSave } = useChecks();
  // The plan page shows the selected stage (its amounts and day counts), so once the choice is saved the page is refreshed.
  const router = useContext(AppRouterContext);
  const stageKey = (["d3", "w2", "far"] as const).find((k) => checks[`stage-${k}`]) ?? null;
  const setStageKey = (k: string | null) => {
    let changed = false;
    for (const sk of ["d3", "w2", "far"]) if (!!checks[`stage-${sk}`] !== (sk === k)) { toggle(`stage-${sk}`, true); changed = true; }
    if (changed && router) afterSave(() => router.refresh());
  };
  return { stageKey, setStageKey };
}

/** The stage filter, shown directly under the navigation at the top of each section. */
export function StageFilter({ overview, planId, live }: { overview?: Overview; planId: string; live?: LiveState }) {
  const lv = useLive(planId, live);
  const { stageKey, setStageKey } = useStageChoice();
  const stages = overview?.stages ?? [];
  if (!overview || !lv.enabled || stages.length === 0) return null;
  const horizonDays = Math.max(14, lv.settings.scenarioDays ?? 14);
  const stage = stages.find((s) => s.key === stageKey) ?? stages.find((s) => s.days === horizonDays);
  return (
    <div className="mt-4 no-print" data-testid="stage-filter">
      <h3 className="text-sm font-semibold">Show the list for</h3>
      <div role="group" aria-label="Stage" className="mt-1 flex flex-wrap gap-2">
        {stages.map((s) => (
          <button key={s.key} type="button" aria-pressed={stage?.key === s.key} onClick={() => setStageKey(s.key)} className={`min-h-[44px] rounded-lg border px-3 text-sm font-semibold ${stage?.key === s.key ? "border-brand bg-brand-soft text-brand" : "border-line"}`}>
            {s.key === "far" ? `Go further: ${s.label}` : s.label}
          </button>
        ))}
      </div>
      <p className="mt-1 text-sm text-muted">{GRID_LINE} Each stage includes the one before it.{stage ? ` The ${stage.label} list: ${stage.gear.filter((g) => !g.later).length} items, about ${usdRange(stage.totalLow, stage.totalHigh)}.` : ""}</p>
    </div>
  );
}
