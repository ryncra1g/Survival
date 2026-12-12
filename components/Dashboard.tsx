"use client";
import { useEffect, useState } from "react";
import type { Overview } from "@/lib/plan/document";
import { labels } from "@/lib/brandLabels";
import { gotId } from "./BuyIfNeeded";
import { useChecks } from "./ChecksContext";
import { useStageChoice } from "./StageFilter";
import { spaceLine } from "@/lib/plan/spaceLine";
import { useLive, type LiveState } from "./useLiveOwned";
import { Chevron } from "./Chevron";
import { Notice } from "./Notice";
import { ReadyMark } from "./Illustration";
import { KitCard } from "./KitCard";
import { EssentialsToggle } from "./EssentialsToggle";
import { legacyParents, OPTIONAL_HEADING, ROW_NOTES } from "@/lib/catalog/kits";
import { groupByKit } from "@/lib/catalog/kitGroups";
import { BuyNote, StepExtras, type StepView } from "./StepExtras";
import { howToText, nextSteps, REASSURANCE, startHeading } from "@/lib/plan/nextSteps";

import { listTotals, totalsLine, usd, usdRange } from "@/lib/plan/format";
const PHASE = { 1: "Buy now (life safety)", 2: "Next (power & comfort)", 3: "Upgrades" } as const;

/** A priority step and the stage it belongs to ("This week", "This month"…), in plan order. */
export type PriorityStep = { stage: string; step: StepView };

/**
 * The plan's first screen (visual calm pass): one idea at a time. The reassurance, "Start with these 3" with one count,
 * three compact step cards (details behind "How to do it"), and one quiet link to the rest of the week. Nothing else:
 * the numbers and the shopping list are in <PlanOverview> below. Ticks sync like the checklists (ChecksProvider).
 */
export function Dashboard({ priority, affiliate = false, top }: { priority: PriorityStep[]; affiliate?: boolean; top?: React.ReactNode }) {
  const { checks, toggle } = useChecks();
  // A step ticked from "the rest of the week" stays a few seconds, struck through, with Undo.
  const [justDone, setJustDone] = useState<string[]>([]);
  useEffect(() => {
    if (!justDone.length) return;
    const t = setTimeout(() => setJustDone([]), 5000);
    return () => clearTimeout(t);
  }, [justDone]);
  // Just-ticked steps keep their place (with Undo) for a few seconds: lib/plan/nextSteps.ts `linger`.
  const { open, stage, onFirst, shown, rest, startWith, count, fresh } = nextSteps(priority, checks, justDone);
  const heading = startHeading(onFirst, startWith.length, open.length, shown.length);

  const card = ({ step, stage: s }: PriorityStep, rest = false) => {
    const done = !!checks[step.id];
    const title = step.title ?? step.text;
    const detail = howToText(step);
    const hasHow = detail || step.why || step.buy || step.link || step.see;
    return (
      <li key={step.id} className="rounded-xl bg-surface px-3 py-1" data-testid={rest ? "rest-step-card" : "step-card"}>
        <div className="flex gap-1">
          {/* 44px tap target around the box */}
          <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
            <input
              type="checkbox"
              className="size-5 accent-[var(--brand)]"
              checked={done}
              onChange={() => {
                toggle(step.id);
                setJustDone((j) => (done ? j.filter((x) => x !== step.id) : [...j, step.id]));
              }}
              aria-label={`Done: ${title}`}
            />
          </label>
          <div className="min-w-0 flex-1 pt-2.5 pb-1">
            <p className={done ? "text-muted line-through" : "font-medium"}>
              {title}
              {/* A card from a later stage (e.g. This month) says so, next to the count for this one. */}
              {!done && s !== stage && <span className="ml-2 whitespace-nowrap rounded bg-bg px-1.5 py-0.5 text-xs font-normal text-muted">{s}</span>}
            </p>
            {done ? (
              <p className="text-sm" role="status">
                Done.{" "}
                <button type="button" className="underline text-brand min-h-[44px] px-1" onClick={() => { toggle(step.id); setJustDone((j) => j.filter((x) => x !== step.id)); }}>
                  Undo
                </button>
              </p>
            ) : (
              hasHow && (
                <details className="group/how">
                  <summary className="tap list-none cursor-pointer text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
                    How to do it<span aria-hidden className="ml-1 inline-block transition-transform group-open/how:rotate-90">›</span>
                  </summary>
                  <div className="pb-1">
                    {detail && <p className="max-w-prose">{detail}</p>}
                    <StepExtras step={step} buyNote={{ affiliate }} />
                  </div>
                </details>
              )
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    // On phones the title and 3 cards fill exactly one screen, so everything else starts below the fold. Only with 3
    // cards: with fewer (or everything done) the page just flows on, with no empty screen (code review).
    <div className={shown.length >= 3 ? "max-sm:min-h-[calc(100svh-12rem)]" : ""} data-testid="first-screen">
    {top}
    <section aria-labelledby="dash-h" className="mt-3" data-testid="dashboard">
      <h2 id="dash-h" className="sr-only">{labels.dashboard}</h2>

      {/* DA-1: say "you can do this" before showing any work. */}
      {fresh && (
        <div className="flex items-center gap-3">
          <ReadyMark className="size-14 shrink-0" />
          <p className="text-lg font-semibold leading-snug" data-testid="reassurance">{REASSURANCE}</p>
        </div>
      )}

      {stage ? (
        <div className={fresh ? "mt-5" : ""} data-testid="next-up">
          <div className="flex items-baseline justify-between gap-3">
            {startWith.length > 0 || onFirst ? <h3 className="text-lg font-bold">{heading.title}</h3> : <span />}
            {/* One count only (item 2): "0 of 3 done", then "This week: N of 10". */}
            {count && <span className="tabular text-sm text-muted shrink-0" data-testid="stage-progress">{count}</span>}
          </div>
          {heading.note && <p className="text-sm text-muted" data-testid="can-wait">{heading.note}</p>}
          <ul className="mt-3 space-y-3">{shown.map((p) => card(p))}</ul>
          {rest.length > 0 && (
            <details className="mt-2" data-testid="more-this-stage">
              <summary className="tap list-none cursor-pointer text-brand underline [&::-webkit-details-marker]:hidden" data-testid="more-this-stage-toggle">
                See the rest of {stage.toLowerCase()} ({rest.length} more)
              </summary>
              <ul className="mt-2 space-y-3">{rest.map((p) => card(p, true))}</ul>
              <a href="#priorities" className="tap mt-2 text-sm underline no-print">This month, Later and the full priority list</a>
            </details>
          )}
          {/* Always reachable, even when nothing else is left in this stage (code review). */}
          {rest.length === 0 && <a href="#priorities" className="tap mt-1 text-sm underline no-print">This month, Later and the full priority list</a>}
        </div>
      ) : (
        <p className="font-semibold">Every priority step is done. Keep the plan up to date with the maintenance calendar.</p>
      )}
    </section>
    </div>
  );
}

/**
 * The raw-land add-on (PR 6). Offered on purpose, not in the questionnaire. It is for land the household owns or has the
 * owner's permission to use: the tick has to be made before it can be added. An older "raw land" answer is not permission,
 * so it shows the add-on open and unticked, with a one-time note, and the add-on stays off until it is ticked.
 */
function RawLandAddOn({ planId, on, legacy, onChange }: { planId: string; on: boolean; legacy: boolean; onChange: (v: boolean) => void }) {
  const [ok, setOk] = useState(false);
  const key = `rp_land_${planId}`;
  const [noteGone, setNoteGone] = useState(true);
  useEffect(() => {
    try {
      setNoteGone(localStorage.getItem(key) === "1");
    } catch {
      setNoteGone(false);
    }
  }, [key]);
  const dismiss = () => {
    setNoteGone(true);
    try {
      localStorage.setItem(key, "1");
    } catch {}
  };
  return (
    <details className="card p-4" data-testid="raw-land-addon" open={legacy && !on ? true : undefined}>
      <summary className="min-h-[44px] cursor-pointer font-bold">Land of your own to stay on (optional)</summary>
      {legacy && !on && !noteGone && (
        <Notice tone="info" live={false} className="mt-2" testId="raw-land-note" action={{ label: "Got it", onClick: dismiss }}>
          You mentioned land with no buildings. Confirm it&apos;s yours or you have permission, and we&apos;ll add it to your plan.
        </Notice>
      )}
      <p className="mt-2 text-sm text-muted">Adds a shelter and supplies plan for land you own or have the owner&apos;s permission to use.</p>
      {on ? (
        <button type="button" className="btn-ghost mt-2 min-h-[44px] border border-line px-3 text-sm" onClick={() => { dismiss(); onChange(false); }}>Remove land from my plan</button>
      ) : (
        <>
          <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--brand)]" checked={ok} onChange={(e) => setOk(e.target.checked)} />
            <span>This is land I own, or the owner has said I can use it.</span>
          </label>
          <button type="button" disabled={!ok} className="btn-ghost mt-2 min-h-[44px] border border-line px-3 text-sm disabled:opacity-40" onClick={() => onChange(true)}>Add land to my plan</button>
        </>
      )}
    </details>
  );
}

/** "I have some of it": how many of this line the household already has. The need doesn't change, only what is left to buy. */
function HaveAmount({ name, need, value, onAmount }: { name: string; need: number; value: number; onAmount: (n: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const n = Math.max(0, Math.min(need, Math.floor(Number(draft) || 0)));
    setDraft(String(n));
    if (n !== value) onAmount(n);
  };
  return (
    <label className="flex shrink-0 items-center gap-1 text-sm text-muted">
      <span>Have</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={need}
        className="input w-16 min-h-[44px] text-center"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget.blur())}
        aria-label={`How many ${name} you already have (of ${need})`}
      />
      <span>of {need}</span>
    </label>
  );
}

/**
 * Below the first screen: the Day 0 link, the key numbers (each with its math) and the shopping list. The gear count
 * shows only once something is ticked or marked owned (item 2: one count on the first screen).
 */
export function PlanOverview({ overview, buyHref, affiliate = false, planId = "", live }: { overview?: Overview; buyHref: Record<string, string>; affiliate?: boolean; planId?: string; live?: LiveState }) {
  const { checks, toggle } = useChecks();
  // Live plan: "I have this" is an answer to the rules engine (the plan is rebuilt). Without it (the demo), it is a tick.
  const lv = useLive(planId, live);
  // Stage filter: 3 days, 2 weeks, and the optional Go further. Each stage is a whole shopping list for that horizon.
  const stages = overview?.stages ?? [];
  // The plan's own horizon is 2 weeks, or the Go further horizon. Marking what you have is done on that list only: amounts
  // and ticks are about the plan's needs, and the shorter lists are views of it.
  const horizonDays = Math.max(14, lv.settings.scenarioDays ?? 14);
  const horizon = stages.find((s) => s.days === horizonDays);
  // The current list is saved with the plan's ticks (stage-d3 / stage-w2 / stage-far), so the PDF, the fridge sheet and the
  // email use the same choice.
  // Derived from the ticks, so the filter at the top of each section and this list always agree (and a saved stage restores in the demo).
  const { stageKey, setStageKey } = useStageChoice();
  const stage = stages.find((s) => s.key === stageKey) ?? horizon;
  const editable = !stage || stage.days === horizonDays;
  const gear = stage?.gear ?? overview?.gear ?? [];
  // Optional extras: never in `gear`, so never in the progress count, the totals or the "left to buy" list.
  const optionalGear = stage?.optional ?? overview?.optional ?? [];
  const spending = lv.settings.spending ?? "standard";
  const short = lv.settings.shortOnSpace === true;
  const kitStage = stages.find((s) => s.key === "d3");
  // The one-time "now covers 2 weeks" note: shown until dismissed (remembered in this browser).
  const noteKey = `rp_2w_${planId}`;
  const [noteGone, setNoteGone] = useState(true);
  useEffect(() => {
    try {
      setNoteGone(localStorage.getItem(noteKey) === "1");
    } catch {
      setNoteGone(false);
    }
  }, [noteKey]);
  const dismissNote = () => {
    setNoteGone(true);
    try {
      localStorage.setItem(noteKey, "1");
    } catch {}
  };
  const farDays = (lv.settings.scenarioDays ?? 14) > 14 ? (lv.settings.scenarioDays as number) : 0;
  // Plans from before the live plan keep their old "I have this" ticks: the first change sends them along as owned.
  const gotAny = (id: string) => [id, ...legacyParents(id)].some((x) => !!checks[gotId(x)]);
  const isHave = (id: string) => (lv.enabled ? lv.owned.has(id) || (gotAny(id) && !lv.touched.has(id)) : gotAny(id));
  const legacyTicks = (overview?.gear ?? []).filter((g) => checks[gotId(g.itemId)]).map((g) => g.itemId);
  const setHave = (id: string, want: boolean) => {
    if (!lv.enabled) return toggle(gotId(id));
    // An old tick must not come back after a reload: clear it when the person un-ticks.
    if (!want && checks[gotId(id)]) toggle(gotId(id));
    lv.toggle(id, want, legacyTicks);
  };
  const ownedRows = (overview?.owned ?? []).filter((o) => !gear.some((g) => g.itemId === o.itemId));
  const got = gear.filter((g) => isHave(g.itemId));
  const ownedHave = ownedRows.filter((o) => lv.owned.has(o.itemId));
  const left = gear.filter((g) => !isHave(g.itemId) && !g.later);
  const leftLow = left.reduce((t, g) => t + g.low, 0);
  const leftHigh = left.reduce((t, g) => t + g.high, 0);
  return (
    <section aria-label="Your numbers and shopping list" className="mt-10 space-y-6" data-testid="plan-overview">
      {/* The one thing to find fast when weather turns */}
      <a href="#day0" className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 font-semibold text-brand no-underline no-print">
        <span>Storm or outage coming? Open your Day 0 checklist</span>
        <span aria-hidden>→</span>
      </a>

      {/* Key numbers, each with its math */}
      {overview && (
        <div>
          <h2 className="text-lg font-bold">Your numbers</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3" aria-label="Key numbers">
            {overview.stats.map((s) => (
              <li key={s.key}>
                <a href={`#${s.anchor}`} className="block h-full rounded-xl bg-surface p-3 no-underline hover:outline hover:outline-2 hover:outline-brand">
                  <span className="block text-xl font-bold text-brand tabular">{s.value}</span>
                  <span className="block text-sm">{s.label}</span>
                  <span className="block text-xs text-muted tabular">{s.math}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Spending level and stages. The Spending level sets every gear slot at once; there is no budget to go over. */}
      {overview && lv.enabled && (
        <div className="card p-4" data-testid="spending">
          {live?.horizonMoved && !noteGone && (
            <Notice tone="info" live={false} className="mb-3" testId="horizon-moved" action={{ label: "Got it", onClick: dismissNote }}>
              Your plan now covers 2 weeks. You can filter to 3 days anytime.
            </Notice>
          )}
          <h2 className="font-bold">Spending level</h2>
          <p className="text-sm text-muted">Sets every item at once. Change any item on its own in Recommended gear.</p>
          <div role="group" aria-label="Spending level" className="mt-2 grid grid-cols-3 gap-2">
            {(["essential", "standard", "premium"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={spending === l} onClick={() => lv.setSetting({ spending: l })} className={`min-h-[44px] rounded-lg border px-2 text-sm font-semibold ${spending === l ? "border-brand bg-brand-soft text-brand" : "border-line"}`}>
                {{ essential: "Essential", standard: "Standard", premium: "Premium" }[l]}
              </button>
            ))}
          </div>
          <div className="mt-4 border-t border-line pt-3" data-testid="short-on-space">
            <button type="button" role="switch" aria-checked={short} onClick={() => lv.setSetting({ shortOnSpace: !short })} className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left">
              <span>
                <span className="block font-semibold">Short on space</span>
                <span className="block text-sm text-muted">Swaps to compact water and puts your 3-day kit first.</span>
              </span>
              <span aria-hidden className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full px-1 ${short ? "justify-end bg-brand" : "justify-start bg-line"}`}>
                <span className="size-5 rounded-full bg-white" />
              </span>
            </button>
            {overview.space && (
              <p className="mt-2 text-sm tabular" data-testid="space-line">{spaceLine(overview.space)}</p>
            )}
            {short && kitStage && (
              <div className="mt-3 rounded-xl bg-bg p-3" data-testid="kit-first">
                <h3 className="font-semibold">Start with your 3-day kit</h3>
                <p className="text-sm text-muted">Buy these first and keep them together in one place everyone in your household knows. The rest can wait.</p>
                <ul className="mt-2 list-disc pl-5 text-sm">
                  {kitStage.gear.filter((g) => !g.later).map((g) => (
                    <li key={g.itemId}>{g.name}{g.qty > 1 ? ` × ${g.qty}` : ""}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {overview.budget && <p className="mt-2 tabular text-sm" data-testid="running-total">Whole list at this level: {totalsLine(listTotals(stage ?? { ...overview.budget, gear: overview.gear }))}{kitStage && stage?.key !== "d3" && <> <span className="text-muted">·</span> <span data-testid="three-day-total">3-day kit: {usdRange(listTotals(kitStage).gearLow, listTotals(kitStage).gearHigh)} of gear{listTotals(kitStage).supplies > 0 ? ` and about ${usd(listTotals(kitStage).supplies)} of food and supplies` : ""}</span></>}</p>}
          {stages.length > 0 && (
            <>
              <p className="mt-4 text-sm text-muted">Choose which list to show (3 days, 2 weeks or Go further) at the top of each section below.</p>
              <div className="mt-2 flex flex-wrap gap-2" data-testid="go-further">
                {farDays === 0 ? (
                  <>
                    <button type="button" className="btn-ghost border border-line text-sm px-3 min-h-[44px]" onClick={() => { setStageKey(null); lv.setSetting({ scenarioDays: 30 }); }}>Go further: plan for 30 days</button>
                    <button type="button" className="btn-ghost border border-line text-sm px-3 min-h-[44px]" onClick={() => { setStageKey(null); lv.setSetting({ scenarioDays: 90 }); }}>or 90 days</button>
                  </>
                ) : (
                  <button type="button" className="btn-ghost border border-line text-sm px-3 min-h-[44px]" onClick={() => { setStageKey(null); lv.setSetting({ scenarioDays: 14 }); }}>Back to 2 weeks</button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Raw-land add-on: only land you own or have permission to use. Never public land. */}
      {overview && lv.enabled && <RawLandAddOn planId={planId} on={lv.settings.rawLand === true} legacy={live?.rawLandLegacy === true} onChange={(v) => lv.setSetting({ rawLand: v })} />}

      {/* Shopping list: everything the plan recommends, with "I have this" ticks */}
      {gear.length > 0 && (
        <details className="group rounded-xl bg-surface" id="shopping">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="font-bold">Shopping list</span>
              <span className="block text-sm text-muted tabular">{left.length ? `${left.length} items to buy now or next · ${totalsLine({ gearLow: leftLow, gearHigh: leftHigh, supplies: listTotals({ ...(overview?.budget ?? { totalLow: 0, totalHigh: 0 }), gear: overview?.gear }).supplies })}` : "You have everything planned for now"}</span>
              {got.length + ownedHave.length > 0 && <span className="block text-sm text-muted tabular" data-testid="overall-progress">You have {got.length + ownedHave.length} of {gear.length + ownedRows.length} gear items</span>}
            </span>
            <Chevron />
          </summary>
          <div className="px-4 pb-4">
            <EssentialsToggle />
            <p className="text-sm text-muted">Check off what you already have. It comes off your total and its Buy buttons disappear.</p>
            {lv.enabled && !editable && horizon && <p className="mt-1 text-sm text-muted" data-testid="view-only">This is the {stage?.label} list. To mark what you have, switch to the {horizon.label} list.</p>}
            {/* Item 3: beside the Buy buttons. */}
            {left.some((g) => buyHref[g.itemId]) && <BuyNote affiliate={affiliate} className="mt-2" />}
            {([1, 2, 3] as const).map((ph) => {
              const rows = gear.filter((g) => g.phase === ph);
              const all: ((typeof rows)[number] & { optional?: boolean })[] = [...rows, ...optionalGear.filter((g) => g.phase === ph).map((g) => ({ ...g, optional: true }))];
              if (!all.length) return null;
              return (
                <div key={ph} className="mt-4">
                  <h3 className="text-sm font-semibold">{PHASE[ph]}</h3>
                  <ul className="mt-1 divide-y divide-line">
                    {groupByKit(all, (g) => isHave(g.itemId)).map((grp) => {
                      const row = (g: (typeof all)[number], headed = false) => {
                      const have = isHave(g.itemId);
                      const opt = !!g.optional;
                      return (
                        <li key={g.itemId} className={opt ? "g-row opacity-70" : "g-row"} data-testid={opt ? "gear-row-optional" : "gear-row"} data-ess={g.ess ? undefined : "no"}>
                          <label className="g-lab">
                            <input type="checkbox" className="g-cb" checked={have} disabled={lv.enabled && !editable} onChange={() => setHave(g.itemId, !have)} aria-label={`I have: ${g.name}`} />
                            <span className={`min-w-0 ${have ? "text-muted line-through" : ""}`}>
                              <span className="line-clamp-2" data-testid="gear-name">{opt && !headed ? "Optional: " : ""}{g.name}</span>
                              <span className="g-sub">
                                {(g.have ?? 0) > 0 && <span data-testid="have-note">You have {g.have} of {g.need}. Buy {g.qty}: </span>}
                                <span className="whitespace-nowrap" data-testid="gear-price">{g.qty > 1 ? `${g.qty} × ${usdRange(g.low / g.qty, g.high / g.qty)} = ` : ""}{usdRange(g.low, g.high)}</span>
                                {opt && (ROW_NOTES[g.itemId] ?? []).map((t) => <span key={t} className="block">{t}</span>)}
                                {g.later && <span className="ml-2 text-xs rounded px-1.5 py-0.5 bg-bg border border-line">set aside for later</span>}
                              </span>
                            </span>
                          </label>
                          {lv.enabled && editable && !have && (g.need ?? g.qty) > 1 && <HaveAmount name={g.name} need={g.need ?? g.qty} value={lv.amounts[g.itemId] ?? g.have ?? 0} onAmount={(n) => (n >= (g.need ?? g.qty) ? setHave(g.itemId, true) : lv.setAmount(g.itemId, n))} />}
                          {!have && buyHref[g.itemId] && (
                            <a href={buyHref[g.itemId]} target="_blank" rel="sponsored nofollow noopener noreferrer" className="g-buy" aria-label={`Buy ${g.name} (opens a store)`}>Buy</a>
                          )}
                        </li>
                      );
                      };
                      if (grp.kind === "row") return row(grp.row);
                      const req = grp.rows.filter((g) => !g.optional);
                      const opts = grp.rows.filter((g) => g.optional);
                      const heading = OPTIONAL_HEADING[grp.kit.id];
                      const need = req.filter((g) => !isHave(g.itemId));
                      const lo = need.reduce((t, g) => t + g.low, 0), hi = need.reduce((t, g) => t + g.high, 0);
                      const summary = `${req.length} items · ${req.length - need.length} you have${need.length ? ` · about ${usdRange(lo, hi)} for the rest` : ""}`;
                      return (
                        <li key={grp.kit.id} className="py-2" data-testid="kit-row" data-ess={grp.rows.some((r) => r.ess) ? undefined : "no"}>
                          <KitCard name={grp.kit.name} why={grp.kit.why} summary={summary} allOwned={need.length === 0}>
                            <ul className="divide-y divide-line">{req.map((g) => row(g))}</ul>
                            {opts.length > 0 && (
                              <div data-testid="optional-rows">
                                {heading && <p className="px-3 pt-2 text-sm font-semibold" data-testid="optional-heading">{heading}</p>}
                                <ul className="divide-y divide-line">{opts.map((g) => row(g, !!heading))}</ul>
                              </div>
                            )}
                          </KitCard>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
            {ownedRows.length > 0 && (
              <div className="mt-4" data-testid="owned-list">
                <h3 className="text-sm font-semibold">You already have</h3>
                <ul className="mt-1 divide-y divide-line">
                  {ownedRows.map((o) => (
                    <li key={o.itemId} className="py-2">
                      <label className="flex min-w-0 cursor-pointer items-start gap-3">
                        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--brand)]" checked={lv.owned.has(o.itemId)} onChange={() => setHave(o.itemId, !lv.owned.has(o.itemId))} aria-label={`I have: ${o.name}`} />
                        <span className="min-w-0">{o.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lv.error && <Notice tone="error" size="sm" className="mt-3" testId="live-error">{lv.error}</Notice>}
            {lv.busy && <p className="sr-only" role="status">Updating your plan</p>}
          </div>
        </details>
      )}
    </section>
  );
}
