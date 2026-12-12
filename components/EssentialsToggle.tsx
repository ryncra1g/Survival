"use client";
import { useEffect, useState } from "react";

const KEY = "essentials-only";

/**
 * "Essentials only": a switch that hides the rows that are not must-haves (rows carry data-ess="no"; see globals.css). It is only a
 * view: nothing is counted differently and the plan is unchanged. Every switch on the page stays in step, and the choice is kept for
 * this browser tab (sessionStorage, in try/catch: it works without it).
 */
export function EssentialsToggle({ className = "" }: { className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let v = document.documentElement.dataset.essentials === "on";
    try { if (sessionStorage.getItem(KEY) === "1") v = true; } catch { /* no storage: the page keeps it */ }
    document.documentElement.dataset.essentials = v ? "on" : "off";
    setOn(v);
    const sync = () => setOn(document.documentElement.dataset.essentials === "on");
    window.addEventListener("essentials-changed", sync);
    return () => window.removeEventListener("essentials-changed", sync);
  }, []);
  const set = (v: boolean) => {
    document.documentElement.dataset.essentials = v ? "on" : "off";
    try { sessionStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ok */ }
    window.dispatchEvent(new Event("essentials-changed"));
  };
  return (
    <label className={`no-print inline-flex min-h-[44px] cursor-pointer items-center gap-2 ${className}`} data-testid="essentials-toggle">
      <input type="checkbox" className="g-cb" checked={on} onChange={(e) => set(e.target.checked)} />
      <span className="text-sm font-semibold">Essentials only</span>
      <span className="text-sm text-muted">(life safety and the must-haves)</span>
    </label>
  );
}
