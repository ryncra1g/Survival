import Link from "next/link";
import { AFFILIATE_DISCLOSURE, AMAZON_STATEMENT } from "@/lib/affiliate";
import { LEVEL_LABEL, LEVELS, type Level } from "@/lib/catalog/types";
import { needPath, type Need } from "@/lib/shop/needs";
import type { ShopGroup } from "@/lib/shop/view";

/** The statement shown next to every group of Buy buttons (the same wording as the sitewide line). */
export function ShopDisclosure() {
  return (
    <p className="text-sm" data-testid="affiliate-disclosure">
      <strong>Affiliate links:</strong> {AFFILIATE_DISCLOSURE} {AMAZON_STATEMENT}{" "}
      <Link href="/sources#affiliate" className="underline">Details</Link>
    </p>
  );
}

/** One shop list, server-rendered. The only links off the site are the /go/<item> redirects. No photos, store prices, ratings or reviews. */
export function ShopPage({ need, groups, level }: { need: Need; groups: ShopGroup[]; level: Level }) {
  return (
    <article className="mx-auto max-w-2xl px-4 py-10 space-y-5 leading-relaxed">
      <p className="text-sm text-muted"><Link href="/shop" className="underline tap">All shop lists</Link></p>
      <h1 className="text-2xl font-bold">{need.title}</h1>
      <p className="text-lg">{need.summary}</p>
      <p className="text-sm text-muted">Safety comes first, then the order your plan uses. Price and commission never change the order. Prices are our own estimates.</p>

      <nav aria-label="Level" className="flex flex-wrap gap-2">
        {LEVELS.map((l) =>
          l === level ? (
            <span key={l} className="rounded-lg border border-brand bg-brand-soft font-semibold px-3 min-h-[44px] inline-flex items-center" aria-current="true">{LEVEL_LABEL[l]}</span>
          ) : (
            <Link key={l} href={`${needPath(need.slug)}?level=${l}`} className="rounded-lg border border-line bg-surface px-3 min-h-[44px] inline-flex items-center underline">{LEVEL_LABEL[l]}</Link>
          ),
        )}
      </nav>

      {need.safety.map((s) => (
        <div key={s.title} className="rounded-lg border border-line bg-surface p-4" role="note">
          <p className="font-semibold">{s.title}</p>
          <p>{s.text}</p>
        </div>
      ))}

      {groups.length === 0 && <p className="rounded-lg border border-line bg-surface p-4">Nothing is listed here yet. Build your plan to see what applies to you.</p>}

      {groups.map((g) => (
        <section key={g.phase} className="space-y-3" aria-labelledby={`g${g.phase}`}>
          <h2 id={`g${g.phase}`} className="text-lg font-semibold">{g.heading}</h2>
          <ShopDisclosure />
          <ul className="divide-y divide-line border-y border-line">
            {g.items.map((i) => (
              <li key={i.id} className="py-3 space-y-1" data-item={i.id}>
                <h3 className="font-semibold">{i.name}</h3>
                <p>{i.why}</p>
                {i.why !== i.spec && <p className="text-sm text-muted">What to look for: {i.spec}</p>}
                <p className="text-sm">{i.price}</p>
                {i.installed && <p className="text-sm font-semibold">Installed by a licensed professional.</p>}
                <p><a href={i.href} className="btn" rel="sponsored nofollow noopener" aria-label={`Buy ${i.name}`}>Buy</a></p>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="space-y-2" aria-labelledby="exact-h">
        <h2 id="exact-h" className="text-lg font-semibold">Get amounts for your household</h2>
        <p>Build my plan to get amounts worked out for your household and skip what you already own. This page can&rsquo;t know what you own or how many people you plan for, so it lists everything that fits this need.</p>
        <p><Link href="/start" className="btn">Build my plan</Link></p>
      </section>
    </article>
  );
}
