import { NextResponse } from "next/server";

/**
 * Sink for Content-Security-Policy-Report-Only reports. Logs one short line: the directive and the blocked ORIGIN only (never a path,
 * query, page address or any body text), so nothing a household typed or a plan address can reach a log. Always answers 204.
 */
export async function POST(req: Request) {
  try {
    const text = await req.text();
    if (text.length <= 8_000) {
      const j = JSON.parse(text) as { "csp-report"?: Record<string, unknown> } | Array<{ body?: Record<string, unknown> }>;
      const r = Array.isArray(j) ? j[0]?.body : j["csp-report"];
      const directive = String(r?.["effective-directive"] ?? r?.effectiveDirective ?? r?.["violated-directive"] ?? "").replace(/[^a-z-]/gi, "").slice(0, 40);
      let blocked = String(r?.["blocked-uri"] ?? r?.blockedURL ?? "").slice(0, 300);
      try { blocked = new URL(blocked).origin; } catch { blocked = /^(inline|eval|data|blob)/i.test(blocked) ? blocked.split(/[:\s]/)[0].toLowerCase() : "other"; }
      if (directive) console.warn(`[csp-report] ${directive} blocked ${blocked}`);
    }
  } catch { /* a malformed report is ignored */ }
  return new NextResponse(null, { status: 204 });
}
