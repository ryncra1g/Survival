import { NextResponse } from "next/server";

/**
 * For a free external uptime monitor (see docs/DEPLOY.md). Does no work and reads nothing: no data store, no user, no plan.
 * It answers 200 while the app is serving requests.
 */
export const dynamic = "force-dynamic";
export function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
