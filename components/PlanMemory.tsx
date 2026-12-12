"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/** sessionStorage key for the address of the plan page last opened in this browser tab. */
export const LAST_PLAN_KEY = "last-plan";
const PLAN_PATH = /^\/plan\/[A-Za-z0-9-]{8,64}$/;

/**
 * Remembers where the plan is, only in this browser tab, so the store can offer "Back to my plan". The plan's id is never put in a
 * shop or /go address or in a query string; the store reads it here and links to the plan page itself.
 */
export function RememberPlan() {
  useEffect(() => {
    try {
      if (PLAN_PATH.test(location.pathname)) sessionStorage.setItem(LAST_PLAN_KEY, location.pathname);
    } catch { /* no storage: no link */ }
  }, []);
  return null;
}

/** "Back to my plan" when this tab has opened a plan; nothing otherwise. */
export function BackToPlan({ className = "" }: { className?: string }) {
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => {
    try {
      const p = sessionStorage.getItem(LAST_PLAN_KEY);
      if (p && PLAN_PATH.test(p)) setPath(p);
    } catch { /* no storage: no link */ }
  }, []);
  if (!path) return null;
  return (
    <p className={`no-print ${className}`}>
      <Link href={path} className="underline tap" data-testid="back-to-plan">Back to my plan</Link>
    </p>
  );
}
