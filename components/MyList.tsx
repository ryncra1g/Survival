"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ShopDisclosure } from "@/components/ShopDisclosure";
import { groupByKit } from "@/lib/catalog/kitGroups";
import { listWarnings, needHref, type NeedRef } from "@/lib/shop/crossover";
import { addItem, readList, removeItem, subscribe } from "@/lib/shop/myList";

/** The ids on this browser's list. Empty on the server and on first paint, so the page renders the same either way. */
function useList(): string[] {
  const snap = useSyncExternalStore(subscribe, () => readList().join(","), () => "");
  return snap ? snap.split(",") : [];
}

/** One tick per shop item: "Add to my list" / "On my list. Remove". */
export function MyListToggle({ id, name }: { id: string; name: string }) {
  const on = useList().includes(id);
  return (
    <button
      type="button"
      className="btn-ghost no-print"
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from my list` : `Add ${name} to my list`}
      onClick={() => (on ? removeItem(id) : addItem(id))}
    >
      {on ? "On my list (remove)" : "Add to my list"}
    </button>
  );
}

/** A link to the list with how many items are on it. */
export function MyListLink() {
  const n = useList().length;
  return (
    <p className="no-print">
      <Link href="/shop/my-list" className="underline tap">My list{n > 0 ? ` (${n})` : ""}</Link>
    </p>
  );
}

export interface ListItem {
  id: string;
  name: string;
  price: string;
  href: string;
  installed: boolean;
  group?: string;
  excludes?: string[];
  /** Every shop list the item is on (for "Covers"). */
  needs?: NeedRef[];
}

/** The list view: what was ticked, with Buy links, Print and Build my plan. Items that are no longer in the shop are skipped. */
export function MyListView({ items }: { items: ListItem[] }) {
  const ids = useList();
  const mine = ids.map((id) => items.find((i) => i.id === id)).filter((i): i is ListItem => !!i);
  const warnings = listWarnings(mine);
  const covered = new Map<string, NeedRef>();
  for (const i of mine) for (const n of i.needs ?? []) covered.set(n.slug, n);
  const nameOf = (id: string) => mine.find((i) => i.id === id)?.name ?? id;
  return (
    <div className="space-y-4">
      {covered.size > 0 && (
        <p data-testid="list-covers">
          <strong>Covers:</strong>{" "}
          {[...covered.values()].map((n, k) => (
            <span key={n.slug}>{k > 0 && ", "}<Link href={needHref(n.slug)} className="underline">{n.title.toLowerCase()}</Link></span>
          ))}
        </p>
      )}
      {warnings.map((w, k) => (
        <div key={k} className="rounded-lg border border-line bg-surface p-3 space-y-2" role="note" data-testid="list-warning">
          <p>{w.text}</p>
          <p className="flex flex-wrap gap-2 no-print">
            {w.kind === "double"
              ? w.ids.map((id) => <button key={id} type="button" className="btn-ghost" aria-label={`Remove ${nameOf(id)} from my list`} onClick={() => removeItem(id)}>Remove {nameOf(id)}</button>)
              : <button type="button" className="btn-ghost" aria-label={`Remove ${nameOf(w.remove)} from my list`} onClick={() => removeItem(w.remove)}>Remove {nameOf(w.remove)}</button>}
          </p>
        </div>
      ))}
      {mine.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface p-4" role="status">Nothing on your list yet. Choose &ldquo;Add to my list&rdquo; on any shop list and it will show up here.</p>
      ) : (
        <section className="space-y-3" aria-labelledby="mylist-h">
          <h2 id="mylist-h" className="text-lg font-semibold">On your list</h2>
          <div data-testid="affiliate-disclosure"><ShopDisclosure /></div>
          <ul className="divide-y divide-line border-y border-line" data-testid="my-list">
            {(() => {
              const row = (i: ListItem) => (
              <li key={i.id} className="py-3 space-y-1" data-item={i.id}>
                <h3 className="font-semibold break-words">{i.name}</h3>
                <p className="text-sm">{i.price}</p>
                {i.installed && <p className="text-sm font-semibold">Installed by a licensed pro.</p>}
                <p className="flex flex-wrap gap-3 items-center">
                  <a href={i.href} className="btn" rel="sponsored nofollow noopener" aria-label={`Buy ${i.name}`}>Buy</a>
                  <button type="button" className="btn-ghost no-print" aria-label={`Remove ${i.name} from my list`} onClick={() => removeItem(i.id)}>Remove</button>
                </p>
              </li>
            );
              return groupByKit(mine.map((i) => ({ ...i, itemId: i.id }))).map((g) =>
                g.kind === "row" ? row(g.row) : (
                  <li key={g.kit.id} className="py-3" data-testid="kit-row">
                    <h3 className="font-semibold">{g.kit.name}</h3>
                    <p className="g-sub">{g.kit.why}</p>
                    <ul className="divide-y divide-line">{g.rows.map(row)}</ul>
                  </li>
                ),
              );
            })()}
          </ul>
        </section>
      )}
      <p className="flex flex-wrap gap-3 no-print">
        {mine.length > 0 && <button type="button" className="btn-ghost" onClick={() => window.print()}>Print</button>}
        <Link href="/start" className="btn">Build my plan</Link>
      </p>
    </div>
  );
}
