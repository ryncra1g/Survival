import type { Metadata } from "next";
import Link from "next/link";
import { MyListLink } from "@/components/MyList";
import { BackToPlan } from "@/components/PlanMemory";
import { ShopDisclosure } from "@/components/ShopDisclosure";
import { BRAND } from "@/lib/brand";
import { NEEDS, needPath } from "@/lib/shop/needs";

export const metadata: Metadata = {
  title: "Shop by need",
  description: `Gear for a power outage, water, food, a go-bag and more, ranked by safety first, with our own price ranges. From ${BRAND.name}.`,
  alternates: { canonical: "/shop" },
};

export default function ShopIndex() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 space-y-5 leading-relaxed">
      <BackToPlan />
      <h1 className="text-2xl font-bold">Shop by need</h1>
      <p>Pick what you are getting ready for and see the gear that fits. Each list puts safety first, then follows the order your plan uses. Price and commission never change the order, and the price ranges are our own estimates.</p>
      <div data-testid="affiliate-disclosure"><ShopDisclosure /></div>
      <MyListLink />
      <ul className="space-y-4">
        {NEEDS.map((n) => (
          <li key={n.slug}>
            <h2 className="text-lg font-semibold"><Link href={needPath(n.slug)} className="underline">{n.title}</Link></h2>
            <p>{n.card}</p>
          </li>
        ))}
      </ul>
      <section className="space-y-2" aria-labelledby="amounts-h">
        <h2 id="amounts-h" className="text-lg font-semibold">How much do you need?</h2>
        <p>These lists can&rsquo;t know your household or what you already own. Your plan works out amounts for you and skips what you have.</p>
        <p><Link href="/start" className="btn">Build my plan</Link></p>
      </section>
    </div>
  );
}
