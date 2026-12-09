import { isId } from "@/lib/ids";
import { loadPlanFor } from "@/lib/server/access";
import { err, sameOrigin } from "@/lib/server/http";
import { getSession } from "@/lib/server/session";

/**
 * "This plan was opened." Opening a plan renders on the server, where a cookie can't be set, so the plan page makes this one
 * small call. loadPlanFor (the same access check as every plan route) records the visit for the 30-day server clock and renews
 * the browser's cookie (at most once a day). Nothing is returned and nothing is saved besides that. A browser that does not own
 * the plan gets 404 and nothing changes.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return err("Bad origin", 403);
  const { id } = await params;
  if (!isId(id)) return err("Not found", 404);
  const plan = await loadPlanFor(await getSession(), id);
  if (!plan) return err("Not found", 404);
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
