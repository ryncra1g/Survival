"use client";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

export type LiveState = { rev: number; ownedItems: string[]; haveAmounts?: Record<string, number> };
type Server = { owned: Set<string>; amounts: Record<string, number> };

const fromState = (s?: Partial<LiveState>): Server => ({ owned: new Set(s?.ownedItems ?? []), amounts: { ...(s?.haveAmounts ?? {}) } });

/**
 * "I have this" and "I have some of it" on the live plan. The change shows at once; changes are sent to the server one
 * at a time, and the page is refreshed when the last one lands, so totals, steps and lists all come from the rules
 * engine. If the server says the plan has moved on (409 stale), the change is re-applied on top of the latest list and
 * sent again. The need never changes: amounts only lower what is left to buy.
 */
export function useLiveOwned(planId: string, live: LiveState | undefined) {
  // The app router when there is one (not in the demo or in server-render tests): a refresh re-renders the rebuilt plan.
  const router = useContext(AppRouterContext);
  const [owned, setOwned] = useState<Set<string>>(() => new Set(live?.ownedItems ?? []));
  const [amounts, setAmounts] = useState<Record<string, number>>(() => ({ ...(live?.haveAmounts ?? {}) }));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  // Items this person has changed here: an old "I have this" tick no longer speaks for them.
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const rev = useRef(live?.rev ?? 0);
  const wantOwned = useRef<Map<string, boolean>>(new Map());
  const wantAmount = useRef<Map<string, number>>(new Map());
  const chain = useRef<Promise<void>>(Promise.resolve());
  const server = useRef<Server>(fromState(live));

  const view = () => {
    const o = new Set(server.current.owned);
    for (const [id, w] of wantOwned.current) (w ? o.add(id) : o.delete(id));
    const a = { ...server.current.amounts };
    for (const [id, n] of wantAmount.current) (n > 0 ? (a[id] = n) : delete a[id]);
    return { o, a };
  };
  const differs = () =>
    [...wantOwned.current].some(([id, w]) => server.current.owned.has(id) !== w) || [...wantAmount.current].some(([id, n]) => (server.current.amounts[id] ?? 0) !== n);

  // A refresh brought a newer plan: take its version and lists as the new starting point.
  useEffect(() => {
    if (!live) return;
    // Only move forward: a refresh that started before our latest change can come back late with an older plan.
    if (live.rev < rev.current) return;
    rev.current = live.rev;
    server.current = fromState(live);
    if (wantOwned.current.size === 0 && wantAmount.current.size === 0) {
      setOwned(new Set(live.ownedItems));
      setAmounts({ ...(live.haveAmounts ?? {}) });
    }
  }, [live?.rev, live?.ownedItems.join(","), JSON.stringify(live?.haveAmounts ?? {})]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const { o, a } = view();
      const res = await fetch(`/api/plans/${planId}/recompute`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rev: rev.current, ownedItems: [...o], haveAmounts: a }) });
      if (res.ok) {
        const j = (await res.json()) as LiveState;
        rev.current = j.rev;
        server.current = fromState(j);
        return;
      }
      if (res.status === 409) {
        const j = (await res.json().catch(() => ({}))) as { error?: string } & Partial<LiveState>;
        if (j.error === "stale" && typeof j.rev === "number") {
          rev.current = j.rev;
          server.current = fromState(j);
          continue; // re-apply our change on the latest list
        }
        throw new Error(j.error === "consent" ? "Your plan needs the latest Terms. Open Change my answers to update it." : "This plan can't be updated here. Use Change my answers.");
      }
      if (res.status === 429) throw new Error("That's a lot of changes at once. Wait a moment and try again.");
      throw new Error("We couldn't update your plan. Try again.");
    }
    throw new Error("Your plan changed in another tab. Reload and try again.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  const enqueue = useCallback(() => {
    setPending((p) => p + 1);
    chain.current = chain.current.then(async () => {
      try {
        // An earlier request may already have carried this change: only ask the server when something differs.
        if (differs()) await send();
        setPending((p) => p - 1);
      } catch (e) {
        setPending((p) => p - 1);
        setError(e instanceof Error ? e.message : "We couldn't update your plan.");
        wantOwned.current.clear();
        wantAmount.current.clear();
        setOwned(new Set(server.current.owned));
        setAmounts({ ...server.current.amounts });
        return;
      }
      // Drop what the server now has; if nothing is left waiting, show the rebuilt plan.
      for (const [id, w] of [...wantOwned.current]) if (server.current.owned.has(id) === w) wantOwned.current.delete(id);
      for (const [id, n] of [...wantAmount.current]) if ((server.current.amounts[id] ?? 0) === n) wantAmount.current.delete(id);
      if (wantOwned.current.size === 0 && wantAmount.current.size === 0) router?.refresh();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, send]);

  /** Tick or un-tick "I have this". Ticking clears any partial amount; `legacy` are old ticks that become owned now. */
  const toggle = useCallback(
    (itemId: string, want: boolean, legacy: string[] = []) => {
      if (!live) return;
      setError(null);
      const adopt = legacy.filter((id) => id !== itemId && !touched.has(id) && !wantOwned.current.has(id) && !server.current.owned.has(id));
      for (const id of adopt) wantOwned.current.set(id, true);
      wantOwned.current.set(itemId, want);
      wantAmount.current.set(itemId, 0); // a full tick (or un-tick) replaces any partial amount
      setTouched((t) => new Set([...t, itemId, ...adopt]));
      const v = view();
      setOwned(v.o);
      setAmounts(v.a);
      enqueue();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live, touched, enqueue],
  );

  /** "I have some of it": how many of this line the household already has. 0 clears it. The caller turns "all of it" into a full tick. */
  const setAmount = useCallback(
    (itemId: string, n: number) => {
      if (!live) return;
      setError(null);
      wantAmount.current.set(itemId, Math.max(0, Math.floor(n)));
      setTouched((t) => new Set([...t, itemId]));
      const v = view();
      setOwned(v.o);
      setAmounts(v.a);
      enqueue();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live, enqueue],
  );

  return { enabled: !!live, owned, amounts, touched, toggle, setAmount, error, busy: pending > 0 };
}
