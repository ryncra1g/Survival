"use client";
import { Notice } from "./Notice";
import { useLive, type LiveState } from "./useLiveOwned";

const OPTIONS = [
  { value: "none", label: "None", sub: "" },
  { value: "household", label: "Household filter", sub: "Gravity or pump, fills containers" },
  { value: "personal", label: "Personal filter", sub: "Straw or bottle, like LifeStraw" },
  { value: "both", label: "Both", sub: "" },
] as const;

/**
 * The water filter, on the Water card (it used to be a question). "None" is the starting answer: the plan then suggests a
 * household filter. Choosing what you already have rebuilds the plan, so it never sells a filter you own.
 */
export function WaterFilterControl({ planId, live }: { planId: string; live: LiveState }) {
  const lv = useLive(planId, live);
  const value = lv.settings.waterFilter ?? "none";
  return (
    <div className="card mt-3 p-4 no-print" data-testid="water-filter-control">
      <h3 className="font-bold">Do you already have a water filter for emergencies?</h3>
      <p className="text-sm text-muted">Not a fridge or pitcher filter. The plan stops suggesting one you have.</p>
      <div role="group" aria-label="Water filter you already have" className="mt-2 grid grid-cols-2 gap-2">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => lv.setSetting({ waterFilter: o.value })}
            className={`min-h-[44px] rounded-lg border px-2 py-2 text-left text-sm ${value === o.value ? "border-brand bg-brand-soft text-brand" : "border-line"}`}
          >
            <span className="block font-semibold">{o.label}</span>
            {o.sub && <span className="block text-xs text-muted">{o.sub}</span>}
          </button>
        ))}
      </div>
      {lv.error && <Notice tone="error" size="sm" className="mt-3" testId="water-filter-error">{lv.error}</Notice>}
      {lv.busy && <p className="sr-only" role="status">Updating your plan</p>}
    </div>
  );
}
