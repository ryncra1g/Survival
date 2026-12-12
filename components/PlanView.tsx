import { AFFILIATE_DISCLOSURE, AMAZON_STATEMENT } from "@/lib/affiliate";
import type { Block, Overview, PlanDocument } from "@/lib/plan/document";
import { Checklist } from "./Checklist";
import { ChecksProvider } from "./ChecksContext";
import { CompareOptions } from "./CompareOptions";
import { PlanTabs } from "./PlanTabs";
import { StageFilter } from "./StageFilter";
import { BuyIfNeeded } from "./BuyIfNeeded";
import { Dashboard, PlanOverview, type PriorityStep } from "./Dashboard";
import { LiveProvider, type LiveState } from "./useLiveOwned";
import { WaterFilterControl } from "./WaterFilterControl";
import { CHAPTER_ICON, Icon, SECTION_ICON } from "./Icon";
import { Chevron } from "./Chevron";
import { KitCard } from "./KitCard";
import { EssentialsToggle } from "./EssentialsToggle";
import { groupByKit } from "@/lib/catalog/kitGroups";
import { OPTIONAL_HEADING } from "@/lib/catalog/kits";
import { CommsFill, type CommsArea } from "./CommsFill";
import { groupIntoChapters } from "@/lib/plan/chapters";
import { BRAND } from "@/lib/brand";
import { isId } from "@/lib/ids";
import { HelpStrip, productIndex, resolveStep, StepExtras, type StepView } from "./StepExtras";
import { matchMaterials } from "@/lib/tips/match";
import { TIP_MATERIALS } from "@/lib/tips/library";
import { KIND_LABEL, kindLabelsAt, kindOf, type Kind } from "@/lib/plan/kinds";
import { COLLAPSED_STAGES } from "@/lib/plan/priority";
import { priorityItems } from "@/lib/plan/nextSteps";

/** D8: a small label where the kind of content changes: Good to know / To do / To have. */
function KindLabel({ kind }: { kind: Kind }) {
  const tone = kind === "do" ? "text-brand" : kind === "have" ? "text-ink bg-accent/25" : "text-muted";
  return <p className={`mt-4 mb-1 inline-block rounded px-1.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide ${tone}`} data-kind={kind}>{KIND_LABEL[kind]}</p>;
}

const toneCls = { danger: "border-danger text-danger", warning: "border-warn text-warn", info: "border-info text-info" } as const;

type ChooseFn = (group: string, level: "mix" | "essential" | "standard" | "premium") => void;

/** `affiliate`: some Buy links earn a commission, so the inline disclosure shows. */
type Ctx = {
  /** The household's communications-plan entries, with where they are saved (set on a live plan only). */
  comms?: { planId: string; live: LiveState; initial: Record<string, string>; area?: CommsArea };
  products: ReturnType<typeof productIndex>;
  href: (itemId: string) => string;
  affiliate: boolean;
  budget?: Overview["budget"];
  diyTips: boolean;
  /** Accounts track (D8): "To have" items link to their inventory row. */
  inventoryHref?: (itemId: string) => string;
  /** Accounts track (D3b × D2): names of inventory items the household has, to match tip materials. */
  ownedNames?: string[];
};

/** D3b: "No time to buy? Use what you have." Only rendered when DIY_TIPS_ENABLED is on. */
function TipsBox({ b, ownedNames }: { b: Extract<Block, { type: "tips" }>; ownedNames?: string[] }) {
  return (
    <aside className="my-4 rounded-lg border border-line bg-surface p-4" data-testid="diy-tips">
      <h4 className="font-semibold">No time to buy? Use what you have</h4>
      <ul className="mt-2 space-y-2 text-sm">
        {b.tips.map((t) => (
          <li key={t.id}>
            <strong>{t.situation}</strong> {t.steps.join(" ")}{" "}
            <a href={t.source.url} className="tap-inline underline" rel="noopener">{t.source.label}</a>
            {ownedNames && (() => {
              const m = matchMaterials(TIP_MATERIALS[t.id] ?? [], ownedNames);
              return m.length ? <span className="block text-ok" data-testid="tip-have">You have: {m.join(", ")}</span> : null;
            })()}
          </li>
        ))}
      </ul>
      {b.dontDo.length > 0 && (
        <>
          <p className="mt-3 text-sm font-semibold text-[var(--danger)]" data-safety>Don&apos;t do this</p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {b.dontDo.map((d) => <li key={d}>{d}</li>)}
          </ul>
        </>
      )}
    </aside>
  );
}

function BlockView({ b, planId, buyHref, sectionId, onChoose, ctx }: { b: Block; planId: string; buyHref?: (itemId: string) => string; sectionId: string; onChoose?: ChooseFn; ctx: Ctx }) {
  switch (b.type) {
    case "tips":
      return ctx.diyTips ? <TipsBox b={b} ownedNames={ctx.ownedNames} /> : null;
    case "help":
      return <HelpStrip b={b} products={ctx.products} href={ctx.href} affiliate={ctx.affiliate} />;
    case "levelchoice":
      return (
        <div className="my-4">
          <h4 className="font-semibold">{b.caption}</h4>
          <CompareOptions planId={planId} group={b.group} levels={b.levels} back={sectionId} budget={ctx.budget} onChoose={onChoose} />
        </div>
      );
    case "products":
      return (
        <div className="my-4">
          {b.caption && <h4 className="mt-5 mb-2 font-semibold">{b.caption}</h4>}
          {!b.compact && sectionId === "gear" && <EssentialsToggle />}
          {b.compact && <p className="text-sm text-muted -mt-1 mb-2">What to look for is in <a href="#gear" className="tap-inline underline">Recommended gear</a>.</p>}
          {b.items.some((i) => i.buyable) && <p className="text-sm text-ink mb-2" data-testid="affiliate-disclosure"><strong>Affiliate links:</strong> {BRAND.name} may earn a commission if you buy through these Buy links, at no extra cost to you. {AMAZON_STATEMENT} <a href="/sources#affiliate" className="tap-inline underline">Details</a></p>}
          <ul className="divide-y divide-line border-y border-line">
            {(() => {
              const itemRow = (i: (typeof b.items)[number], headed = false) => (
              <li key={i.itemId} className={`${b.compact ? "g-row" : "g-row g-top"}${i.optional ? " opacity-70" : ""}`} data-optional={i.optional ? "true" : undefined} data-ess={i.ess ? undefined : "no"}>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {i.optional && !headed ? "Optional: " : ""}{i.name} {i.qty && <span className="text-muted font-normal whitespace-nowrap">{i.qty}</span>} {i.later && <span className="text-xs align-middle rounded px-1.5 py-0.5 bg-bg border border-line font-normal">set aside for later</span>}
                  </p>
                  {!b.compact && <p className="text-sm text-muted mt-0.5">{i.spec}</p>}
                  <p className="text-sm mt-0.5">{i.price}{!b.compact && i.models.length ? ` · e.g. ${i.models.join("; ")}` : ""}</p>
                  {ctx.inventoryHref && <a href={ctx.inventoryHref(i.itemId)} className="text-sm underline no-print" data-testid="to-have-inventory">In my inventory</a>}
                </div>
                {i.buyable && (
                  <BuyIfNeeded itemId={i.itemId}>
                  <a href={buyHref ? buyHref(i.itemId) : `/go/${encodeURIComponent(i.itemId)}?p=${planId}&src=web`} target="_blank" rel="sponsored nofollow noopener noreferrer" className="g-buy" aria-label={`Buy ${i.name} (opens a store, affiliate link)`}>
                    Buy
                  </a>
                  </BuyIfNeeded>
                )}
                {/* Its own full-width row under the item (not the text column beside Buy), so option names don't wrap on phones. */}
                {!b.compact && i.slotNote && <p className="basis-full text-sm text-muted" data-testid="slot-note">{i.slotNote}</p>}
                {!b.compact && i.levels && i.group && (
                  <div className="basis-full min-w-0">
                    <CompareOptions planId={planId} group={i.group} levels={i.levels} back={sectionId} budget={ctx.budget} models={i.models} onChoose={onChoose} />
                  </div>
                )}
              </li>
              );
              return groupByKit(b.items).map((grp) =>
                grp.kind === "row" ? itemRow(grp.row) : (
                  <li key={grp.kit.id} className="py-2" data-testid="kit-row" data-ess={grp.rows.some((r) => r.ess) ? undefined : "no"}>
                    <KitCard name={grp.kit.name} why={grp.kit.why} summary={`${grp.rows.filter((r) => !r.optional).length} items`}>
                      <ul className="divide-y divide-line">{grp.rows.filter((r) => !r.optional).map((r) => itemRow(r))}</ul>
                      {grp.rows.some((r) => r.optional) && (
                        <div data-testid="optional-rows">
                          {OPTIONAL_HEADING[grp.kit.id] && <p className="px-3 pt-2 text-sm font-semibold" data-testid="optional-heading">{OPTIONAL_HEADING[grp.kit.id]}</p>}
                          <ul className="divide-y divide-line">{grp.rows.filter((r) => r.optional).map((r) => itemRow(r, !!OPTIONAL_HEADING[grp.kit.id]))}</ul>
                        </div>
                      )}
                    </KitCard>
                  </li>
                ),
              );
            })()}
          </ul>
        </div>
      );
    case "paragraph":
      return <p className="my-3">{b.text}</p>;
    case "subheading":
      return <h4 className="mt-5 mb-1 font-semibold">{b.text}</h4>;
    case "bullets":
      return (
        <ul className="my-3 list-disc pl-5 space-y-1">
          {b.items.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      );
    case "checklist":
      return <Checklist items={b.items.map((i) => resolveStep(i, ctx.products, ctx.href))} affiliate={ctx.affiliate} />;
    case "table":
      if (b.fill && ctx.comms) return <CommsFill b={b} planId={ctx.comms.planId} live={ctx.comms.live} initial={ctx.comms.initial} area={ctx.comms.area} />;
      return (
        <div className="my-4 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <table className="w-full text-sm border-collapse">
            {b.caption && <caption className="text-left text-muted font-semibold pb-1">{b.caption}</caption>}
            <thead>
              <tr>{b.columns.map((c, i) => <th key={i} scope="col" className="text-left p-2 border-b-2 border-line bg-bg font-semibold">{c}</th>)}</tr>
            </thead>
            <tbody>
              {b.rows.map((r, ri) => (
                <tr key={ri} className="align-top">
                  {r.map((cell, ci) => <td key={ci} className={`p-2 border-b border-line ${b.blank ? "h-11 border border-line" : ""} ${cell.startsWith("  ") ? "pl-5" : ""} ${!b.blank && r.slice(1).every((x) => !x) ? "font-semibold" : ""}`}>{cell.trim()}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "ifthen":
      return (
        <div className="my-4 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr>
                <th scope="col" className="text-left p-2 border-b-2 border-line bg-bg w-[45%]">If…</th>
                <th scope="col" className="text-left p-2 border-b-2 border-line bg-bg">Then…</th>
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className="align-top">
                  <td className="p-2 border-b border-line">{r.if}</td>
                  <td className="p-2 border-b border-line">{r.then}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "callout":
      return (
        <div className={`my-4 border-l-4 bg-bg p-3 rounded-r ${toneCls[b.tone]}`} role={b.tone === "danger" ? "note" : undefined} data-safety={b.tone === "danger" ? "" : undefined}>
          <p className="font-semibold">{b.title}</p>
          <p className="text-ink mt-1">{b.text}</p>
        </div>
      );
  }
}

/**
 * Sections that start open. None: the dashboard above carries "what to do now", so the plan below reads as
 * a short index (title + one-line summary) and each section opens on tap or from a link.
 */
const OPEN_SECTIONS = new Set<string>();
const SHORT: Record<string, string> = {
  snapshot: "Your household",
  priorities: "Priority list",
  day0: "Day 0",
  hazards: "Your hazards",
  heat: "Heat",
  power: "Power & fuel",
  cooking: "Cooking",
  sanitation: "Sanitation",
  firstaid: "First aid",
  comms: "Comms & cash",
  security: "Security",
  neighbors: "Neighbors",
  skills: "Skills",
  kids: "Kids",
  "leaving-home": "Leaving home",
  "getting-around": "Getting around",
  evacuation: "Evacuation",
  budget: "Budget",
  gear: "Gear",
  maintenance: "Maintenance",
};

export function PlanView({
  doc,
  planId,
  buyHref,
  checks,
  sync = false,
  onChoose,
  afterDashboard,
  top,
  diyTips = false,
  inventoryBase,
  ownedNames,
  live,
  comms,
  area,
}: {
  /** Live plan: the plan's version and what the household owns. "I have this" rebuilds the plan on the server. */
  live?: LiveState;
  /** Accounts track (ACCOUNTS_ENABLED): link "To have" items to the inventory, and match tip materials. */
  inventoryBase?: string;
  ownedNames?: string[];
  /** D3b: show "No time to buy? Use what you have" boxes (DIY_TIPS_ENABLED, passed by the server page). */
  diyTips?: boolean;
  /** The household's communications-plan entries and the area links under that table (a live plan only). */
  comms?: Record<string, string>;
  area?: CommsArea;
  /** Shown right under the dashboard (e.g. email, PDF, change an answer), before the plan chapters. */
  afterDashboard?: React.ReactNode;
  /** The plan's title block. With the dashboard it makes up the phone's first screen (visual calm pass, item 1). */
  top?: React.ReactNode;
  doc: PlanDocument;
  planId: string;
  buyHref?: (itemId: string) => string;
  checks?: Record<string, boolean>;
  sync?: boolean;
  /** Demo only: switch a level without a server. */
  onChoose?: ChooseFn;
}) {
  const chapters = groupIntoChapters(doc.sections);
  const ctx: Ctx = { ...(live && comms ? { comms: { planId, live, initial: comms, area } } : {}), products: productIndex(doc), href: (id) => (buyHref ? buyHref(id) : `/go/${encodeURIComponent(id)}?p=${planId}&src=web`), affiliate: true, budget: doc.overview?.budget, diyTips, inventoryHref: inventoryBase ? (id) => `${inventoryBase}#${id}` : undefined, ownedNames };
  return (
    <ChecksProvider planId={planId} initial={checks} sync={sync}>
    <LiveProvider planId={planId} live={live}>
      <article>
        {/* Visual calm pass: the first screen is the reassurance and 3 steps; everything else starts below it. */}
        <PlanTabs
          header={top}
          chapters={chapters.map((ch) => ({ id: ch.id, title: ch.title, short: ch.short, sections: ch.items.map((x) => ({ id: x.id, title: SHORT[x.id] ?? x.title })) }))}
          panels={Object.fromEntries(
            chapters.map((ch) => [
              ch.id,
              <>
            {/* Do now opens with the plan's first screen and overview (Start with these 3, key numbers, Spending, the shopping list, the Day 0 link). */}
            {ch.id === "do-now" && (
              <>
                <Dashboard priority={prioritySteps(doc, ctx)} affiliate={ctx.affiliate} top={undefined} />
                <StageFilter overview={doc.overview} planId={planId} live={live} />
                <PlanOverview overview={doc.overview} planId={planId} live={live} affiliate={ctx.affiliate} buyHref={Object.fromEntries([...ctx.products.keys()].map((id) => [id, ctx.href(id)]))} />
                {afterDashboard}
              </>
            )}
            {/* Visual calm pass: one icon set (components/Icon.tsx), more room between chapters and cards, fewer borders. */}
            <h2 id={`ch-${ch.id}-h`} className={ch.id === "do-now" ? "mt-10 flex items-center gap-2 text-2xl font-bold text-brand" : "mt-2 flex items-center gap-2 text-2xl font-bold text-brand"}>
              <Icon name={CHAPTER_ICON[ch.id] ?? "checklist"} className="size-6" />
              {ch.title}
            </h2>
            {ch.id !== "do-now" && <StageFilter overview={doc.overview} planId={planId} live={live} />}
            {/* D10: one card per section, 2 across on phones, with its key number. Tapping a card opens it full
                width (grid-column 1 / -1); dense flow fills the gap it leaves. Works without JavaScript. */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 [grid-auto-flow:dense]" data-testid="section-cards">
            {ch.items.map((s) => (
              <details key={s.id} id={s.id} data-section open={OPEN_SECTIONS.has(s.id)} className="group min-w-0 scroll-mt-20 rounded-xl bg-surface open:col-span-2 [&:not([open])]:overflow-hidden">
                <summary className="list-none cursor-pointer p-3 sm:p-4 h-full group-open:h-auto flex flex-col [&::-webkit-details-marker]:hidden">
                  <span className="flex items-start justify-between gap-2">
                    <h3 id={`${s.id}-h`} className="flex items-start gap-2 font-bold leading-snug group-open:text-lg">
                      {SECTION_ICON[s.id] && <Icon name={SECTION_ICON[s.id]} className="mt-0.5 size-5 text-brand" />}
                      <span className="min-w-0">{s.title}</span>
                    </h3>
                    <Chevron />
                  </span>
                  {s.key ? (
                    <span className="mt-auto pt-2 block tabular group-open:hidden" data-testid="card-key">
                      <span className="block text-xl font-bold text-brand leading-tight">{s.key.value}</span>
                      <span className="block text-xs text-muted">{s.key.label}</span>
                    </span>
                  ) : (
                    <span className="mt-1 text-sm text-muted line-clamp-2 group-open:hidden">{s.summary}</span>
                  )}
                  {/* Opened: the full summary in the tinted box. */}
                  <span className="hidden group-open:block mt-3 rounded bg-brand-soft p-3 text-ink">{s.summary}</span>
                </summary>
                <div className="px-4 sm:px-6 pb-6 [&_p]:max-w-[65ch] [&_li]:max-w-[65ch]">
                  {s.id === "evacuation" && isId(planId) && (
                    <p className="mt-3 no-print"><a href={`/plan/${planId}/places`} className="btn-ghost border border-line text-sm px-3 min-h-[44px] inline-flex items-center">Add your backup destination (printable)</a></p>
                  )}
                  {s.id === "water" && live && <WaterFilterControl planId={planId} live={live} />}
                  {(() => {
                    // The dashboard's shopping list replaces the compact shopping list inside the Priority list on the web
                    // (email and PDF keep it).
                    const blocks = s.blocks.filter((b) => !(doc.overview && s.id === "priorities" && b.type === "products" && b.compact) && !(b.type === "tips" && !diyTips));
                    const render = (list: Block[]) => {
                      const labels = kindLabelsAt(list);
                      return list.map((b, i) => (
                        <div key={i}>
                          {labels[i] && <KindLabel kind={labels[i]} />}
                          <BlockView b={b} planId={planId} buyHref={buyHref} sectionId={s.id} onChoose={onChoose} ctx={ctx} />
                        </div>
                      ));
                    };
                    if (s.id !== "priorities") return render(blocks);
                    // UX-7: "This week" stays open; "This month" and "Later" are collapsed, one tap away.
                    return stageSegments(blocks).map((seg, i) =>
                      seg.stage ? (
                        <details key={i} className="mt-3 rounded-lg border border-line" data-stage={seg.stage}>
                          <summary className="min-h-[44px] cursor-pointer px-3 py-2.5 font-semibold">{seg.stage}</summary>
                          <div className="px-3 pb-3">{render(seg.blocks)}</div>
                        </details>
                      ) : (
                        <div key={i}>{render(seg.blocks)}</div>
                      ),
                    );
                  })()}
                </div>
              </details>
            ))}
            </div>
            {/* UX-38: the disclaimer card is part of Do now only (the header line and the footer carry it on every tab). */}
            {ch.id === "do-now" && (
              <section id="about" className="card p-4 my-4 scroll-mt-24 text-sm text-muted">
                        <p>{doc.disclaimer}</p>
                        <p className="mt-2"><strong>Affiliate disclosure:</strong> {doc.affiliateDisclosure ?? AFFILIATE_DISCLOSURE} {AMAZON_STATEMENT}</p>
                        <p className="mt-2"><a href="/sources" className="tap underline">Sources &amp; safety</a>: where this guidance comes from.</p>
                      </section>
            )}
          </>,
            ]),
          )}
        />
      </article>
    </LiveProvider>
    </ChecksProvider>
  );
}

/**
 * Splits the Priority list into the open part ("This week") and the collapsed stages (UX-7). A collapsed stage runs
 * from its heading to the next stage heading; "Later" also holds "Skills to practice". The heading itself becomes the
 * <summary>, so it isn't repeated inside.
 */
export function stageSegments(blocks: Block[]): { stage: string | null; blocks: Block[] }[] {
  const out: { stage: string | null; blocks: Block[] }[] = [{ stage: null, blocks: [] }];
  for (const b of blocks) {
    if (b.type === "subheading" && COLLAPSED_STAGES.includes(b.text)) {
      out.push({ stage: b.text, blocks: [] });
      continue;
    }
    out[out.length - 1].blocks.push(b);
  }
  return out.filter((seg) => seg.stage || seg.blocks.length);
}

/** Every Priority-list step with its stage, in plan order, for the dashboard's "Next up". */
function prioritySteps(doc: PlanDocument, ctx: Ctx): PriorityStep[] {
  // The same list the PDF, the fridge checklist and the email start from (lib/plan/nextSteps.ts priorityItems).
  return priorityItems(doc).map(({ stage, step }) => ({ stage, step: resolveStep(step, ctx.products, ctx.href) }));
}
