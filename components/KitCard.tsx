"use client";
import { useId, useState, type ReactNode } from "react";

/**
 * One old bundle shown as ONE card, with its parts as rows inside. On phones the card is collapsed (a button with aria-expanded);
 * from 640 px up and in print the rows are always shown, with no script needed for that default. The header says the group's name,
 * one line on why, and a summary (counts and what is left to buy), computed by the caller from the parts still needed.
 */
export function KitCard({ name, why, summary, allOwned, headingLevel = 4, children }: { name: string; why: string; summary: string; allOwned?: boolean; headingLevel?: 3 | 4; children: ReactNode }) {
  const H = `h${headingLevel}` as "h3" | "h4";
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`k-card${allOwned ? " k-done" : ""}`} data-testid="kit-card">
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
      <div id={id} className={`k-rows ${open ? "block" : "hidden"} sm:block print:block`}>{children}</div>
    </div>
  );
}
