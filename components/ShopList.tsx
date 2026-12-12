"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { needHref, type NeedRef } from "@/lib/shop/crossover";
import { KitCard } from "@/components/KitCard";
import { ShopDisclosure } from "@/components/ShopDisclosure";
import { groupByKit } from "@/lib/catalog/kitGroups";
import { ROW_NOTES } from "@/lib/catalog/kits";
import { addHave, addItems, readHave, readList, removeHave, removeItem, subscribe, subscribeHave } from "@/lib/shop/myList";
import { addItem } from "@/lib/shop/myList";
import type { ShopItem } from "@/lib/shop/view";

const usd = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
const range = (lo: number, hi: number) => (lo === hi ? usd(lo) : `${usd(lo)} to ${usd(hi)}`);

function useIds(read: () => string[], sub: (fn: () => void) => () => void): string[] {
  const snap = useSyncExternalStore(sub, () => read().join(","), () => "");
  return snap ? snap.split(",") : [];
}
export const useListIds = () => useIds(readList, subscribe);
export const useHaveIds = () => useIds(readHave, subscribeHave);

/** "Also helps with: power outage, go-bag" (links to the other lists this item is on). */
export function Also({ refs }: { refs: NeedRef[] }) {
  if (!refs.length) return null;
  return (
    <p className="text-sm" data-testid="also-helps">
      Also helps with:{" "}
      {refs.map((r, k) => (
        <span key={r.slug}>
          {k > 0 && ", "}
          <Link href={needHref(r.slug)} className="underline">{r.title.toLowerCase()}</Link>
        </span>
      ))}
    </p>
  );
}

/** One shop row: name, why, our estimate, then "I have this" (kept only in this browser), Add to my list, and one Buy. */
export function ShopRow({ item: i, have, onList, inKit }: { item: ShopItem; have: boolean; onList: boolean; inKit?: boolean }) {
  const H = inKit ? "h4" : "h3"; // a kit card's own name is the h3, so its parts sit one level below
  return (
    <li className={`g-row g-top${have ? " opacity-70" : ""}`} data-item={i.id} data-ess={i.ess ? undefined : "no"}>
      <div className="min-w-0 flex-1">
        <H className="font-semibold break-words">{i.optional ? "Optional: " : ""}{i.name}</H>
        <p>{i.why}</p>
        {i.why !== i.spec && <p className="g-sub">What to look for: {i.spec}</p>}
        <p className="text-sm">{i.price}</p>
        {i.optional && (ROW_NOTES[i.id] ?? []).map((t) => <p key={t} className="text-sm">{t}</p>)}
        {i.installed && <p className="text-sm font-semibold">Installed by a licensed pro.</p>}
        {!inKit && <Also refs={i.also} />}
        <p className="flex flex-wrap items-center gap-3 mt-1 no-print">
          <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
            <input type="checkbox" className="g-cb" checked={have} onChange={() => (have ? removeHave(i.id) : addHave(i.id))} aria-label={`I have: ${i.name}`} />
            <span className="text-sm">I have this</span>
          </label>
          {!have && <a href={i.href} className="btn" rel="sponsored nofollow noopener" aria-label={`Buy ${i.name}`}>Buy</a>}
          <button
            type="button"
            className="btn-ghost"
            aria-pressed={onList}
            aria-label={onList ? `On my list (remove): ${i.name}` : `Add to my list: ${i.name}`}
            onClick={() => (onList ? removeItem(i.id) : addItem(i.id))}
          >
            {onList ? "On my list (remove)" : "Add to my list"}
          </button>
        </p>
      </div>
    </li>
  );
}

/** One "Also helps with" line for a whole card: the lists any of its parts is on, once. */
function KitAlso({ items }: { items: ShopItem[] }) {
  const seen = new Map<string, NeedRef>();
  for (const i of items) for (const r of i.also) seen.set(r.slug, r);
  return <div className="px-3 pt-2"><Also refs={[...seen.values()]} /></div>;
}

/** The items of one group of Buy buttons: single products as rows, the parts of a kit together in one card. */
export function ShopList({ items }: { items: ShopItem[] }) {
  const list = new Set(useListIds());
  const have = new Set(useHaveIds());
  const row = (i: ShopItem, inKit = false) => <ShopRow key={i.id} item={i} have={have.has(i.id)} onList={list.has(i.id)} inKit={inKit} />;
  return (
    <>
    <div data-testid="affiliate-disclosure"><ShopDisclosure /></div>
    <ul className="divide-y divide-line border-y border-line">
      {groupByKit(items.map((i) => ({ ...i, itemId: i.id })), (i) => have.has(i.id)).map((g) => {
        if (g.kind === "row") return row(g.row);
        const need = g.rows.filter((i) => !have.has(i.id) && !i.optional); // an optional part is never counted or added by the card
        const lo = need.reduce((t, i) => t + i.low, 0), hi = need.reduce((t, i) => t + i.high, 0);
        const req = g.rows.filter((i) => !i.optional);
        const summary = `${req.length} items · ${req.length - need.length} you have${need.length ? ` · about ${range(lo, hi)} for the rest` : ""}`;
        return (
          <li key={g.kit.id} className="py-2" data-testid="kit-row" data-ess={g.rows.some((r) => r.ess) ? undefined : "no"}>
            <KitCard headingLevel={3} name={g.kit.name} why={g.kit.why} summary={summary} allOwned={need.length === 0}>
              <KitAlso items={g.rows} />
              <ul className="divide-y divide-line">{g.rows.map((i) => row(i, true))}</ul>
              {need.length > 0 && (
                <p className="p-2 no-print">
                  <button type="button" className="btn-ghost" onClick={() => addItems(need.map((i) => i.id))}>Add the ones I need</button>
                </p>
              )}
            </KitCard>
          </li>
        );
      })}
    </ul>
    </>
  );
}
