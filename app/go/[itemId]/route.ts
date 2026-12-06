import { NextResponse } from "next/server";
import { buyUrl, isAmazon } from "@/lib/affiliate";
import { isId } from "@/lib/ids";
import { loadConstants } from "@/lib/server/config";
import { env } from "@/lib/server/env";
import { clientIp, limit, LIMITS } from "@/lib/server/ratelimit";
import { getSession } from "@/lib/server/session";
import { store } from "@/lib/server/store";

/**
 * Tracked Buy link. Counts the click (email_events type "affiliate_click", provider_id = item id)
 * and redirects to the item's affiliate URL or an Amazon search with the Associates tag.
 * Only catalog destinations are possible, so this can't be used as an open redirect.
 * The click is only counted when it is within the per-address limit and isn't a repeat of the same item within seconds; the
 * visitor is redirected either way. An item's level and stage are catalog fields, so reports read them from the item id.
 */
export async function GET(req: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  const [item, { constants }] = await Promise.all([store.listCatalog().then((c) => c.find((i) => i.id === itemId)), loadConstants()]);
  const dest = item ? buyUrl(item, constants.affiliate.amazonTag) : null;
  if (!dest) return NextResponse.redirect(new URL("/", env.appUrl), 302);
  const url = new URL(req.url);
  const src = url.searchParams.get("src") === "email" ? "email" : "web";
  // Defence in depth: never send email traffic to Amazon (not allowed by the Associates agreement).
  if (src === "email" && isAmazon(dest)) {
    const p = url.searchParams.get("p");
    return NextResponse.redirect(new URL(isId(p) ? `/plan/${p}#priorities` : "/account", env.appUrl), 302);
  }
  const session = await getSession().catch(() => null);
  const ip = await clientIp().catch(() => "local");
  const count = (await limit(`go:ip:${ip}`, LIMITS.goClicksPerIpHour, 3600).catch(() => true)) && (await limit(`go:dup:${ip}:${itemId}`, 1, LIMITS.goDuplicateWindowSec).catch(() => true));
  if (count) await store.addEmailEvent({ user_id: session?.uid || null, type: "affiliate_click", provider_id: itemId, sent_at: new Date().toISOString() }).catch(() => {});
  const res = NextResponse.redirect(dest, 302);
  res.headers.set("X-Robots-Tag", "noindex");
  // The store never learns which page of ours the visitor came from (the plan's address stays with us).
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Plan-Source", src);
  return res;
}
