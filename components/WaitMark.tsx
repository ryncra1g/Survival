"use client";
import { useEffect, useRef, useState } from "react";

/** Show a wait indicator only if the wait is longer than this, and keep it up at least this long once shown (no flicker). */
export const WAIT_SHOW_AFTER_MS = 400;
export const WAIT_MIN_VISIBLE_MS = 800;

/**
 * True while an indicator should be on screen for work that is running (`busy`): not at all for a quick one (under ~400 ms),
 * and once shown, for at least ~800 ms.
 */
export function useDelayedBusy(busy: boolean, showAfter = WAIT_SHOW_AFTER_MS, minVisible = WAIT_MIN_VISIBLE_MS): boolean {
  const [show, setShow] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    if (busy) {
      if (show) return;
      const t = setTimeout(() => { shownAt.current = Date.now(); setShow(true); }, showAfter);
      return () => clearTimeout(t);
    }
    if (!show) return;
    const left = Math.max(0, minVisible - (Date.now() - shownAt.current));
    const t = setTimeout(() => setShow(false), left);
    return () => clearTimeout(t);
  }, [busy, show, showAfter, minVisible]);
  return show;
}

/**
 * The one waiting animation: the house-and-check mark drawing itself in the brand colors, the check appearing, looping smoothly.
 * No words on screen: one line for screen readers. Under prefers-reduced-motion it is a still mark (see globals.css).
 */
export function WaitMark({ label = "Building your plan", className = "size-28" }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" data-testid="wait-mark" className="inline-block">
      <span className="sr-only">{label}</span>
      <svg aria-hidden="true" focusable="false" viewBox="0 0 56 56" className={`wait-mark ${className}`}>
        <circle className="wm-ring" cx="28" cy="28" r="27" fill="var(--brand-soft)" />
        <path className="wm-fill" d="M19 26 V40 H37 V26 Z" fill="var(--surface)" stroke="none" />
        <path className="wm-roof" pathLength={1} d="M15 28 L28 17 L41 28" fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path className="wm-walls" pathLength={1} d="M19 26 V40 H37 V26" fill="none" stroke="var(--brand)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path className="wm-check" pathLength={1} d="M23 33 l4 4 l7 -8" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
