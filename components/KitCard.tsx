"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * One old bundle shown as ONE card, with its parts as rows inside. On phones the card is collapsed (a button with aria-expanded);
 * from 640 px up and in print the rows are always shown, with no script needed for that default. The header says the group's name,
 * one line on why, and a summary (counts and what is left to buy), computed by the caller from the parts still needed.
 */
export function KitCard({ name, why, summary, allOwned, headingLevel = 4, children }: { name: string; why: string; summary: string; allOwned?: boolean; headingLevel?: 3 | 4; children: ReactNode }) {
  const H = `h${headingLevel}` as "h3" | "h4";
  const [open, setOpen] = useState(false);
  const [reveal, setReveal] = useState(false); // "Essentials only" is on, and this card's other rows are shown anyway
  const [hidden, setHidden] = useState(0); // how many of this card's rows "Essentials only" is hiding
  const rows = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const count = () => setHidden(rows.current ? rows.current.querySelectorAll('[data-ess="no"]').length : 0);
    count();
    window.addEventListener("essentials-changed", count);
    return () => window.removeEventListener("essentials-changed", count);
  });
  return (
    <div className={`k-card${allOwned ? " k-done" : ""}`} data-testid="kit-card" data-reveal={reveal ? "1" : undefined}>
      <div className="k-head">
        <div className="k-txt">
          <H className="font-semibold break-words">{name}</H>
          <p className="g-sub">{why}</p>
          <p className="g-sub" data-testid="kit-summary">{allOwned ? "You have everything here" : summary}</p>
        </div>
        <button
          type="button"
          className="k-btn no-print"
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${open ? "Hide" : "Show"} the parts of ${name}`}
          onClick={(e) => {
            const top = e.currentTarget.getBoundingClientRect().top;
            setOpen(!open);
            // keep the header where it was on the screen
            requestAnimationFrame(() => window.scrollBy(0, e.currentTarget.getBoundingClientRect().top - top));
          }}
        >
          <svg aria-hidden viewBox="0 0 20 20" className={`size-5 text-brand ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 7.5l5 5 5-5" /></svg>
        </button>
      </div>
      <div id={id} ref={rows} className={`k-rows ${open ? "block" : "hidden"} sm:block print:block`}>{children}
        {/* Only when "Essentials only" is on and this card has rows it hides (CSS shows it only then). */}
        {hidden > 0 && (
          <p className="k-more no-print px-3 pb-2 pt-1">
            <button type="button" className="btn-ghost text-muted" aria-expanded={reveal} onClick={() => setReveal(!reveal)} data-testid="kit-more">
              {reveal ? "Hide the non-essential items" : `${hidden} more ${hidden === 1 ? "item" : "items"} (not essential)`}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
