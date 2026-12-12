import Link from "next/link";
import { guideBySlug, guidePath } from "@/lib/guides";
import { reviewedLabel, GUIDES_LAST_REVIEWED } from "@/lib/guides/reviewed";
import { needBySlug, needPath } from "@/lib/shop/needs";
import type { Block, Guide } from "@/lib/guides/types";

/** One guide, server-rendered: no client JavaScript, no forms, no tracking. */
function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case "p":
      return <p>{b.item.text}</p>;
    case "ul":
      return (
        <ul className="list-disc pl-5 space-y-1">
          {b.items.map((i) => <li key={i.text}>{i.text}</li>)}
        </ul>
      );
    case "note":
      return (
        <div className="rounded-lg border border-line bg-surface p-4" role="note">
          <p className="font-semibold">{b.title}</p>
          <p>{b.item.text}</p>
        </div>
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <caption className="text-left font-semibold pb-1">{b.caption}</caption>
            <thead>
              <tr>{b.columns.map((c, i) => <th key={i} scope="col" className="text-left border-b border-line py-1 pr-3 align-bottom">{c}</th>)}</tr>
            </thead>
            <tbody>
              {b.rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, ci) => (ci === 0 ? <th key={ci} scope="row" className="text-left font-medium border-b border-line py-1 pr-3 align-top">{c}</th> : <td key={ci} className="border-b border-line py-1 pr-3 align-top">{c}</td>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function GuidePage({ guide }: { guide: Guide }) {
  const related = guide.related.map(guideBySlug).filter((g): g is Guide => !!g);
  return (
    <article className="mx-auto max-w-2xl px-4 py-10 space-y-5 leading-relaxed">
      <p className="text-sm text-muted"><Link href="/guides" className="underline tap">All guides</Link></p>
      <h1 className="text-2xl font-bold">{guide.title}</h1>
      <p className="text-lg">{guide.summary}</p>
      {guide.sections.map((s) => (
        <section key={s.heading} className="space-y-2">
          <h2 className="text-lg font-semibold">{s.heading}</h2>
          {s.blocks.map((b, i) => <BlockView key={i} b={b} />)}
        </section>
      ))}
      <section className="space-y-2" aria-labelledby="sources-h">
        <h2 id="sources-h" className="text-lg font-semibold">Sources</h2>
        <ul className="list-disc pl-5 space-y-1">
          {guide.sources.map((s) => <li key={s.url}><a href={s.url} className="underline" rel="noopener">{s.label}</a></li>)}
        </ul>
        <p className="text-sm text-muted">Written in our own words from these official pages. General guidance, not professional advice: follow your local officials in an emergency.</p>
      </section>
      {related.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Related guides</h2>
          <ul className="list-disc pl-5 space-y-1">
            {related.map((g) => <li key={g.slug}><Link href={guidePath(g.slug)} className="underline">{g.title}</Link></li>)}
          </ul>
        </section>
      )}
      {guide.shop && needBySlug(guide.shop) && (
        <p>Looking for gear to go with this? See the <Link href={needPath(guide.shop)} className="underline">{needBySlug(guide.shop)!.title.toLowerCase()} shop list</Link>.</p>
      )}
      <p className="text-sm text-muted">Last reviewed: <time dateTime={GUIDES_LAST_REVIEWED}>{reviewedLabel()}</time></p>
      <p><Link href="/start" className="btn">Build my plan</Link></p>
    </article>
  );
}
