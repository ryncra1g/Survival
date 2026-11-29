"use client";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

export type LiveState = { rev: number; ownedItems: string[] };

/**
 * "I have this" on the live plan. The tick shows at once; the change is sent to the server one at a time, and the page
 * is refreshed when the last one lands, so the totals, steps and lists all come from the rules engine. If the server
 * says the plan has moved on (409 stale), the change is re-applied on top of the latest list and sent again.
 */
export function useLiveOwned(planId: string, live: LiveState | undefined) {
  // The app router when there is one (not in the demo or in server-render tests): a refresh re-renders the rebuilt plan.
  const router = useContext(AppRouterContext);
  const [owned, setOwned] = useState<Set<string>>(() => new Set(live?.ownedItems ?? []));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  // Items this person has ticked or un-ticked here: an old "I have this" tick no longer speaks for them.
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const rev = useRef(live?.rev ?? 0);
  const desired = useRef<Map<string, boolean>>(new Map());
  const chain = useRef<Promise<void>>(Promise.resolve());
  const server = useRef<Set<string>>(new Set(live?.ownedItems ?? []));

  // A refresh brought a newer plan: take its version and list as the new starting point.
  useEffect(() => {
    if (!live) return;
    // Only move forward: a refresh that started before our latest change can come back late with an older plan.
    if (live.rev < rev.current) return;
    rev.current = live.rev;
    server.current = new Set(live.ownedItems);
    if (desired.current.size === 0) setOwned(new Set(live.ownedItems));
  }, [live?.rev, live?.ownedItems.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const next = new Set(server.current);
      for (const [id, want] of desired.current) (want ? next.add(id) : next.delete(id));
      const res = await fetch(`/api/plans/${planId}/recompute`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rev: rev.current, ownedItems: [...next] }) });
      if (res.ok) {
        const j = (await res.json()) as LiveState;
        rev.current = j.rev;
        server.current = new Set(j.ownedItems);
        return;
      }
      if (res.status === 409) {
        const j = (await res.json().catch(() => ({}))) as { error?: string } & Partial<LiveState>;
        if (j.error === "stale" && typeof j.rev === "number") {
          rev.current = j.rev;
          server.current = new Set(j.ownedItems ?? []);
          continue; // re-apply our change on the latest list
        }
        throw new Error(j.error === "consent" ? "Your plan needs the latest Terms. Open Change my answers to update it." : "This plan can't be updated here. Use Change my answers.");
      }
      if (res.status === 429) throw new Error("That's a lot of changes at once. Wait a moment and try again.");
      throw new Error("We couldn't update your plan. Try again.");
    }
    throw new Error("Your plan changed in another tab. Reload and try again.");
  }, [planId]);

  const toggle = useCallback(
    (itemId: string, want: boolean, legacy: string[] = []) => {
      if (!live) return;
      setError(null);
      // Plans from before the live plan: ticks made then become owned items now.
      const adopt = legacy.filter((id) => id !== itemId && !touched.has(id) && !desired.current.has(id) && !server.current.has(id));
      for (const id of adopt) desired.current.set(id, true);
      desired.current.set(itemId, want);
      setTouched((t) => new Set([...t, itemId, ...adopt]));
      setOwned((o) => {
        const n = new Set(o);
        for (const id of adopt) n.add(id);
        want ? n.add(itemId) : n.delete(itemId);
        return n;
      });
      setPending((p) => p + 1);
      chain.current = chain.current.then(async () => {
        try {
          // An earlier request may already have carried this change: only ask the server when something differs.
          if ([...desired.current].some(([id, want]) => server.current.has(id) !== want)) await send();
          // Settled only when no newer change is waiting behind this one.
          setPending((p) => p - 1);
        } catch (e) {
          setPending((p) => p - 1);
          setError(e instanceof Error ? e.message : "We couldn't update your plan.");
          desired.current.clear();
          setOwned(new Set(server.current));
          return;
        }
        // Drop what the server now has; if nothing is left waiting, show the rebuilt plan.
        for (const [id, want] of [...desired.current]) if (server.current.has(id) === want) desired.current.delete(id);
        if (desired.current.size === 0) router?.refresh();
      });
    },
    [live, router, send, touched],
  );

  return { enabled: !!live, owned, touched, toggle, error, busy: pending > 0 };
}
