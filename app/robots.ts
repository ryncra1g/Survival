import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_URL || "http://localhost:3000";
  return {
    rules: [{ userAgent: "*", allow: ["/", "/sample", "/guides", "/shop", "/privacy", "/terms"], disallow: ["/plan/", "/q/", "/admin", "/account", "/api/", "/go/", "/shop/my-list"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
