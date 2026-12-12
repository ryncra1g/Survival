import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopPage } from "@/components/ShopPage";
import { shopLevel } from "@/lib/shop/levels";
import { loadShop } from "@/lib/shop/load";
import { NEEDS, needBySlug, needDescription, needPath, needTitle } from "@/lib/shop/needs";

export const dynamicParams = false;
export const dynamic = "force-dynamic"; // reads the live catalog (what you reviewed in /admin) on every visit

export function generateStaticParams() {
  return NEEDS.map((n) => ({ need: n.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ need: string }> }): Promise<Metadata> {
  const n = needBySlug((await params).need);
  if (!n) return {};
  // The level switch is the same page; the address without it is the one to index.
  return { title: needTitle(n), description: needDescription(n), alternates: { canonical: needPath(n.slug) }, openGraph: { title: needTitle(n), description: needDescription(n), type: "website" } };
}

export default async function Shop({ params, searchParams }: { params: Promise<{ need: string }>; searchParams: Promise<{ level?: string | string[] }> }) {
  const n = needBySlug((await params).need);
  if (!n) notFound();
  const raw = (await searchParams).level;
  const level = shopLevel(Array.isArray(raw) ? raw[0] : raw);
  return <ShopPage need={n} level={level} groups={await loadShop(n, level)} />;
}
