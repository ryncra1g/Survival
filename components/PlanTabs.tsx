"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { CHAPTER_ICON, Icon } from "./Icon";

type NavChapter = { id: string; title: string; short: string; sections: { id: string; title: string }[] };

/** The address's #hash, decoded; a mangled one (like #%zz) is just empty. */
const hashId = () => {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return "";
  }
};

const chapterOf = (chapters: NavChapter[], raw: string) =>
  chapters.find((c) => c.id === raw || `ch-${c.id}` === raw)?.id ?? chapters.find((c) => c.sections.some((s) => s.id === raw))?.id;

/**
 * The plan's five sections as tabs (Do now, Supplies, Power & heat, Leaving home, People & plans). One section shows at a time.
 * Phones (under 768px): a fixed bottom bar, all five in one row, each with an icon and a short label, with room for the home bar.
 * Larger screens: one row at the top of the sections, sticky while scrolling. The selected tab is in the URL (#supplies), so a
 * reload, Back and a shared link keep it; a link to a card (#water) opens the section that holds it, and the card. Without
 * JavaScript every section is shown (the server marks the others hidden, and a noscript rule shows them).
 */
export function PlanTabs({ chapters, panels, header }: { chapters: NavChapter[]; panels: Record<string, ReactNode>; header?: ReactNode }) {
  const [active, setActive] = useState(chapters[0]?.id ?? "");
  const top = useRef<HTMLDivElement>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});

  // The server re-sends the sections after a change (a new array each time), so keep the latest in a ref: the listeners below are set up once.
  const latest = useRef(chapters);
  latest.current = chapters;

  // Show the section a hash names: a section (#supplies, #ch-supplies) or a card (#water, which also opens the card).
  const go = useCallback(() => {
    const raw = hashId();
    if (!raw) return setActive(latest.current[0]?.id ?? "");
    // A section or card id, or any other place on the page (like #email): the tab that holds it.
    const ch = chapterOf(latest.current, raw) ?? document.getElementById(raw)?.closest("[data-panel]")?.getAttribute("data-chapter") ?? undefined;
    if (!ch) return;
    setActive(ch);
    // Once the section is showing (its card is hidden until then): open the card and bring it, or the section, into view.
    requestAnimationFrame(() => {
      const card = document.getElementById(raw);
      if (card instanceof HTMLDetailsElement) card.open = true;
      if (card && card.id !== `ch-${ch}`) card.scrollIntoView();
      else top.current?.scrollIntoView();
    });
  }, []);

  useEffect(() => {
    if (location.hash) go();
    const all = () => document.querySelectorAll<HTMLDetailsElement>("details[data-section]").forEach((d) => (d.open = true));
    window.addEventListener("hashchange", go);
    window.addEventListener("popstate", go);
    window.addEventListener("beforeprint", all);
    return () => {
      window.removeEventListener("hashchange", go);
      window.removeEventListener("popstate", go);
      window.removeEventListener("beforeprint", all);
    };
  }, [go]);

  // A refresh (the plan was rebuilt after a change) can leave the address with an older #section (or none): put the selected one back, so a reload keeps the section.
  const wasRefreshed = useRef(false);
  useEffect(() => {
    if (!wasRefreshed.current) {
      wasRefreshed.current = true;
      return;
    }
    const restore = () => {
      const cur = hashId();
      const first = active === chapters[0]?.id;
      if (cur ? chapterOf(chapters, cur) === active || !chapterOf(chapters, cur) : first) return; // the address names this section (or a card in it), or is some other anchor: leave it
      history.replaceState(history.state, "", `${location.pathname}${location.search}${first ? "" : `#${active}`}`);
    };
    // The router writes the address in its own effect, which can run just after this one: check again a moment later.
    restore();
    const timers = [setTimeout(restore, 0), setTimeout(restore, 300)];
    return () => timers.forEach(clearTimeout);
  }, [chapters, active]);

  const choose = (id: string) => {
    if (hashId() === id) go(); // already in the URL: just bring it into view
    else location.hash = id; // a new history entry, so Back returns to the section before
  };
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = chapters.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i + n - 1) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    tabs.current[chapters[to].id]?.focus();
    choose(chapters[to].id);
  };

  const setAll = (open: boolean) => document.querySelectorAll<HTMLDetailsElement>("details[data-section]").forEach((d) => (d.open = open));
  return (
    <div data-plan-nav>
      <noscript>
        <style>{"[data-panel]{display:block !important}"}</style>
      </noscript>
      <nav
        aria-label="Plan sections"
        data-testid="plan-nav"
        className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:sticky md:inset-x-auto md:bottom-auto md:top-0 md:-mx-4 md:border-b md:border-t-0 md:px-4 md:py-2 md:pb-2"
      >
        <div className="mx-auto flex max-w-3xl md:gap-1 md:rounded-xl md:border md:border-line md:bg-surface md:p-1">
        <div role="tablist" aria-label="Plan sections" className="grid flex-[5] grid-cols-5 md:flex md:flex-[5] md:gap-1">
          {chapters.map((c, i) => {
            const on = c.id === active;
            return (
              <button
                key={c.id}
                ref={(el) => {
                  tabs.current[c.id] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${c.id}`}
                aria-selected={on}
                aria-controls={`ch-${c.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => choose(c.id)}
                onKeyDown={(e) => onKey(e, i)}
                className={`relative flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 text-xs leading-tight md:min-h-[44px] md:flex-1 md:flex-row md:gap-2 md:rounded-lg md:px-3 md:text-sm ${on ? "font-bold text-brand md:bg-brand md:text-brand-ink" : "font-medium text-ink"}`}
              >
                {/* Not by color alone: the selected tab has a bar above it (phones), a bolder label and a filled tab (larger screens). */}
                <span aria-hidden className={`absolute inset-x-3 top-0 h-[3px] rounded-b bg-brand md:hidden ${on ? "" : "hidden"}`} />
                <Icon name={CHAPTER_ICON[c.id] ?? "checklist"} className="size-6 md:size-5" />
                <span className="md:hidden">{c.short}</span>
                <span className="hidden md:inline">{c.title}</span>
              </button>
            );
          })}
        </div>
        {/* The Store is its own set of pages (/shop), so it is a link beside the tabs, not a tab of this page. */}
        <Link href="/shop" data-testid="store-tab" className="relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 text-xs font-medium leading-tight text-ink md:min-h-[44px] md:flex-row md:gap-2 md:rounded-lg md:px-3 md:text-sm">
          <Icon name="store" className="size-6 md:size-5" />
          <span>Store</span>
        </Link>
        </div>
      </nav>
      {header && <div className="mt-4">{header}</div>}
      <div ref={top} className="scroll-mt-4 md:scroll-mt-16" />
      {active !== chapters[0]?.id && (
      <div className="no-print mt-2 flex justify-end gap-4 text-sm">
        <button type="button" className="underline min-h-[44px] px-1" onClick={() => setAll(true)}>Expand all</button>
        <button type="button" className="underline min-h-[44px] px-1" onClick={() => setAll(false)}>Collapse all</button>
      </div>
      )}
      {chapters.map((c) => (
        <section key={c.id} id={`ch-${c.id}`} role="tabpanel" aria-labelledby={`tab-${c.id}`} data-panel data-chapter={c.id} hidden={c.id !== active} className="scroll-mt-16 pt-4" tabIndex={-1}>
          {panels[c.id]}
        </section>
      ))}
    </div>
  );
}
