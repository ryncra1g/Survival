import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { GUIDES, guidePath } from "@/lib/guides";
import { GUIDES_LAST_REVIEWED, reviewedLabel } from "@/lib/guides/reviewed";

export const metadata: Metadata = {
  title: "Emergency preparedness guides",
  description: `Plain-language guides to water, food, power outages and more, written from official sources. From ${BRAND.name}.`,
  alternates: { canonical: "/guides" },
};

export default function GuidesIndex() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 space-y-5 leading-relaxed">
      <h1 className="text-2xl font-bold">Emergency preparedness guides</h1>
      <p>Short, plain-language guides for any household, including one-person households. Each one is written in our own words from official sources, and lists them at the end.</p>
      <ul className="space-y-4">
        {GUIDES.map((g) => (
          <li key={g.slug}>
            <h2 className="text-lg font-semibold"><Link href={guidePath(g.slug)} className="underline">{g.title}</Link></h2>
            <p>{g.description}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">Last reviewed: <time dateTime={GUIDES_LAST_REVIEWED}>{reviewedLabel()}</time></p>
      <p><Link href="/start" className="btn">Build my plan</Link></p>
    </div>
  );
}
