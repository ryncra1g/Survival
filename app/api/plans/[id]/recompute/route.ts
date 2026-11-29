import { z } from "zod";
import { AnswersSchema } from "@/lib/answers/schema";
import { isId } from "@/lib/ids";
import { consentStillValid } from "@/lib/legal";
import { generatePlan } from "@/lib/plan/generate";
import { revOf } from "@/lib/plan/rev";
import { loadPlanFor } from "@/lib/server/access";
import { loadConstants } from "@/lib/server/config";
import { err, json, readJson, sameOrigin } from "@/lib/server/http";
import { withLock } from "@/lib/server/lock";
import { clientIp, limit, LIMITS } from "@/lib/server/ratelimit";
import { getSession } from "@/lib/server/session";
import { store } from "@/lib/server/store";

export const maxDuration = 60;

const Body = z.object({
  /** The plan version the client's copy was built from. */
  rev: z.number().int().min(0).max(1_000_000),
  /** The full list of items the household owns, as the client now has it. */
  ownedItems: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).max(100),
});


/**
 * The live plan: the household changed what it owns, so the same plan (same id, ticks, owner and consent) is rebuilt
 * from the rules engine with that list. Checking a step off never comes here: only ownership changes the plan.
 *
 * Version check: the client sends the version it was looking at. If the plan has moved on (another tap, another tab),
 * nothing is saved and the answer is 409 with the latest version and list, so the client re-applies its change on top
 * of it and retries. Two quick taps therefore never overwrite each other.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return err("Bad origin", 403);
  const { id } = await params;
  if (!isId(id)) return err("Not found", 404);
  const session = await getSession();
  const first = await loadPlanFor(session, id);
  if (!first || !session) return err("Not found", 404);
  const body = Body.safeParse(await readJson(req, 4_000));
  if (!body.success) return err("Invalid");
  if (!(await limit(`recompute:${session.nonce}`, 120, 3600)) || !(await limit(`recompute:ip:${await clientIp()}`, LIMITS.generatePerIpHour * 6, 3600)))
    return err("Too many changes in a short time. Try again shortly.", 429);

  return withLock(`plan:${id}`, async () => {
    // Re-read under the lock: the plan may have changed while this request waited.
    const plan = await loadPlanFor(session, id);
    if (!plan) return err("Not found", 404);
    const current = revOf(plan.computed_quantities);
    const source = await store.getQuestionnaire(plan.questionnaire_id);
    const prev = AnswersSchema.safeParse(source?.answers);
    if (!source || !prev.success) return err("This plan can't be updated. Use Change my answers.", 409);
    if (body.data.rev !== current) return json({ error: "stale", rev: current, ownedItems: prev.data.ownedItems ?? [] }, 409);
    // Consent stays as it was; if the Terms changed since, the household re-confirms through Change my answers.
    if (!consentStillValid(prev.data, plan.consent)) return json({ error: "consent" }, 409);

    const [{ constants, version }, catalog] = await Promise.all([loadConstants(), store.listCatalog()]);
    const known = new Set(catalog.filter((c) => c.active).map((c) => c.id));
    // An item an admin has since retired is dropped quietly (it can't be offered anyway); a new unknown id is refused.
    const stored = new Set(prev.data.ownedItems ?? []);
    const asked = [...new Set(body.data.ownedItems)];
    if (asked.some((x) => !known.has(x) && !stored.has(x))) return err("Unknown item");
    const ownedItems = asked.filter((x) => known.has(x)).sort();
    const answers = { ...prev.data, ownedItems };
    // The model only rewords section summaries; a tap shouldn't wait for it, so a live rebuild uses the template wording.
    const r = await generatePlan(answers, constants, catalog, { useLlm: false });
    const rev = current + 1;
    // Answers first, then the plan; if the plan write fails, put the answers back so the two never disagree.
    await store.updateQuestionnaire(source.id, { answers });
    try {
      await store.replacePlan(plan.id, { computed_quantities: { ...r.computed, constantsVersion: version, rev }, plan: r.document, writer: r.document.writer });
    } catch (e) {
      await store.updateQuestionnaire(source.id, { answers: source.answers });
      throw e;
    }
    return json({ ok: true, rev, ownedItems });
  });
}
