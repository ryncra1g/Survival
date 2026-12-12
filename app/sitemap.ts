import type { MetadataRoute } from "next";
import { GUIDES, guidePath } from "@/lib/guides";
import { GUIDES_LAST_REVIEWED } from "@/lib/guides/reviewed";
import { NEEDS, needPath } from "@/lib/shop/needs";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL || "http://localhost:3000";
  const pages: MetadataRoute.Sitemap = ["", "/sample", "/help", "/about", "/sources", "/privacy", "/terms"].map((p) => ({ url: `${base}${p}`, changeFrequency: p ? "monthly" : "weekly", priority: p ? 0.5 : 1 }));
  const guides: MetadataRoute.Sitemap = ["/guides", ...GUIDES.map((g) => guidePath(g.slug))].map((p) => ({ url: `${base}${p}`, lastModified: GUIDES_LAST_REVIEWED, changeFrequency: "monthly", priority: 0.7 }));
  // The shop's pages change with the catalog, so no lastModified; "My list" is a private page and is left out.
  const shop: MetadataRoute.Sitemap = ["/shop", ...NEEDS.map((n) => needPath(n.slug))].map((p) => ({ url: `${base}${p}`, changeFrequency: "monthly", priority: 0.6 }));
  return [...pages, ...guides, ...shop];
}
