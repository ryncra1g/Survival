import { z } from "zod";
import { isId } from "@/lib/ids";
import { COMMS_IDS, cleanComms, commsOf, isCommsId, withComms } from "@/lib/plan/comms";
import { revOf } from "@/lib/plan/rev";
import { loadPlanFor } from "@/lib/server/access";
import { err, json, readJson, sameOrigin } from "@/lib/server/http";
import { withLock } from "@/lib/server/lock";
import { clientIp, limit, LIMITS } from "@/lib/server/ratelimit";
import { getSession } from "@/lib/server/session";
import { store } from "@/lib/server/store";

const Body = z.object({
  /** The plan version the client's copy was built from (the same check as the live plan). */
  rev: z.number().int().min(0).max(1_000_000),
  /** The fields that changed: field id to the text now in it ("" clears it). Plain text; cleaned and cut to the field's limit here. */
  fields: z
    .record(z.string(), z.string().max(400))
    .refine((f) => Object.keys(f).length >= 1 && Object.keys(f).length <= COMMS_IDS.length && Object.keys(f).every(isCommsId)),
});

/**
 * Save the household's communications-plan entries (names, phone numbers, meeting places) with the plan, encrypted, in the same
 * column as the inventory (no migration). Same protections as the live-plan route: access check, same origin, rate limit and the
 * version check (a plan rebuilt elsewhere answers 409 with the latest version and entries, so nothing is overwritten by a stale page).
 * It never touches the consent record, the plan or the answers. Nothing typed is logged.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return err("Bad origin", 403);
  const { id } = await params;
  if (!isId(id)) return err("Not found", 404);
  const session = await getSession();
  const first = await loadPlanFor(session, id);
  if (!first || !session) return err("Not found", 404);
  const body = Body.safeParse(await readJson(req, 6_000));
  if (!body.success) return err("Invalid");
  if (!(await limit(`comms:${session.nonce}`, 300, 3600)) || !(await limit(`comms:ip:${await clientIp()}`, LIMITS.generatePerIpHour * 30, 3600)))
    return err("Too many changes in a short time. Try again shortly.", 429);

  return withLock(`plan:${id}`, async () => {
    // Re-read under the lock: a rebuild may have happened while this request waited.
    const plan = await loadPlanFor(session, id);
    if (!plan) return err("Not found", 404);
    const current = revOf(plan);
    const saved = commsOf(plan.inventory as Record<string, unknown> | null);
    if (body.data.rev !== current) return json({ error: "stale", rev: current, comms: saved }, 409);
    const next = { ...saved };
    for (const [fid, v] of Object.entries(body.data.fields)) next[fid] = cleanComms(fid, v);
    // Only the inventory column changes: not the plan, the answers, the checks or the consent record.
    await store.updatePlan(plan.id, { inventory: withComms(plan.inventory as Record<string, unknown> | null, next) as never });
    return json({ ok: true, rev: current });
  });
}
