import type { Metadata } from "next";
import Link from "next/link";
import { BackToPlan } from "@/components/PlanMemory";
import { MyListView, type ListItem } from "@/components/MyList";
import { LEVELS } from "@/lib/catalog/types";
import { loadShop } from "@/lib/shop/load";
import { NEEDS } from "@/lib/shop/needs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My list", description: "Items you added in the shop, kept only in this browser.", robots: { index: false, follow: true }, alternates: { canonical: "/shop/my-list" } };

export default async function MyList() {
  // Every item the shop can show, at any level, so a saved item still appears whichever level it was ticked at. The page sends only
  // names, our own price estimates and /go/ links; the list itself never leaves this browser.
  const seen = new Map<string, ListItem>();
  for (const need of NEEDS) for (const level of LEVELS) for (const g of await loadShop(need, level)) for (const i of g.items) if (!seen.has(i.id)) seen.set(i.id, { id: i.id, name: i.name, price: i.price, href: i.href, installed: i.installed, group: i.group, excludes: i.excludes, needs: i.needs });
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 space-y-5 leading-relaxed">
      <BackToPlan />
      <p className="text-sm text-muted no-print"><Link href="/shop" className="underline tap">All shop lists</Link></p>
      <h1 className="text-2xl font-bold">My list</h1>
      <p>This list is saved only in this browser. It isn&rsquo;t carried into your plan in this version, and nothing about it is sent to us. Build your plan to get amounts worked out for your household and skip what you already own.</p>
      <MyListView items={[...seen.values()]} />
    </div>
  );
}
