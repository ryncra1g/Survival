"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/** `toggle(id, true)` saves right away (a choice the page itself depends on, like the stage); `afterSave(fn)` runs fn once, when the next save has landed. */
type Ctx = { checks: Record<string, boolean>; toggle: (id: string, immediate?: boolean) => void; afterSave: (fn: () => void) => void };
const ChecksCtx = createContext<Ctx | null>(null);

/**
 * One shared tick store per plan. Ticks are saved in this browser and, when `sync` is on,
 * to the plan itself (PUT /api/plans/<id>/checks) so they last 30 days in this browser, and follow a confirmed account to any device.
 */
export function ChecksProvider({ planId, initial = {}, sync = false, children }: { planId: string; initial?: Record<string, boolean>; sync?: boolean; children: React.ReactNode }) {
  const key = `rp_checks_${planId}`;
  const [checks, setChecks] = useState<Record<string, boolean>>(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (sync) return; // the server copy is the source of truth
    try {
      setChecks((prev) => ({ ...JSON.parse(localStorage.getItem(key) ?? "{}"), ...prev }));
    } catch {}
  }, [key, sync]);

  const pending = useRef<Record<string, boolean> | null>(null);
  const after = useRef<(() => void)[]>([]);
  const save = useCallback(
    (keepalive: boolean) => {
      const body = pending.current;
      if (!body) return;
      pending.current = null;
      // Callbacks waiting on a save (the stage refresh) belong to this one: it carries the choice they were registered for.
      const waiting = after.current.splice(0);
      if (timer.current) clearTimeout(timer.current);
      fetch(`/api/plans/${planId}/checks`, { method: "PUT", keepalive, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checks: body }) })
        .then((r) => {
          if (r.ok && !keepalive) waiting.forEach((fn) => fn()); // only once the choice is saved
        })
        .catch(() => {});
    },
    [planId],
  );
  // Leaving or reloading within the debounce window: send the last ticks anyway.
  useEffect(() => {
    if (!sync) return;
    const flush = () => save(true);
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [save, sync]);

  const toggle = useCallback(
    (id: string, immediate = false) => {
      setChecks((prev) => {
        const next = { ...prev, [id]: !prev[id] };
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {}
        if (sync) {
          if (timer.current) clearTimeout(timer.current);
          pending.current = next;
          timer.current = setTimeout(() => save(false), immediate ? 0 : 400);
        }
        return next;
      });
    },
    [key, save, sync],
  );
  const afterSave = useCallback((fn: () => void) => void after.current.push(fn), []);
  return <ChecksCtx.Provider value={{ checks, toggle, afterSave }}>{children}</ChecksCtx.Provider>;
}

export function useChecks(): Ctx {
  const c = useContext(ChecksCtx);
  if (!c) throw new Error("Checklist must be inside ChecksProvider");
  return c;
}
