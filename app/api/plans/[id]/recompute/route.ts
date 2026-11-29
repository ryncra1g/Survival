import { z } from "zod";
import { AnswersSchema, deriveStorage, isShortOnSpace, Spending, spendingOf, usesRawLand, WaterFilter } from "@/lib/answers/schema";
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
  /** Dashboard controls: the Spending level, and how far to plan (2 weeks, or Go further: 30 or 90 days). Omitted keeps what is stored. */
  spending: Spending.optional(),
  /** The water filter the household already has (set from the Water card). */
  waterFilter: WaterFilter.optional(),
  /** The Short on space switch (replaces the storage question). */
  shortOnSpace: z.boolean().optional(),
  /** The raw-land add-on: land you own or have permission to use. It needs the permission tick; public land is never offered. */
  rawLand: z.boolean().optional(),
  rawLandPermission: z.boolean().optional(),
  scenarioDays: z.union([z.literal(14), z.literal(30), z.literal(90)]).optional(),
  /** "I have some of it": units per line (and "food" = days). Optional; omitted keeps what is stored. */
  haveAmounts: z.record(z.string().regex(/^[a-z0-9-]{1,40}$/), z.number().int().min(0).max(10_000)).refine((o) => Object.keys(o).length <= 100).optional(),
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
  if (body.data.rawLand === true && body.data.rawLandPermission !== true) return err("Raw land is for land you own or have permission to use. Please confirm that first.");
  if (!(await limit(`recompute:${session.nonce}`, 120, 3600)) || !(await limit(`recompute:ip:${await clientIp()}`, LIMITS.generatePerIpHour * 6, 3600)))
    return err("Too many changes in a short time. Try again shortly.", 429);

  return withLock(`plan:${id}`, async () => {
    // Re-read under the lock: the plan may have changed while this request waited.
    const plan = await loadPlanFor(session, id);
    if (!plan) return err("Not found", 404);
    const current = revOf(plan);
    const source = await store.getQuestionnaire(plan.questionnaire_id);
    const prev = AnswersSchema.safeParse(source?.answers);
    if (!source || !prev.success) return err("This plan can't be updated. Use Change my answers.", 409);
    if (body.data.rev !== current) return json({ error: "stale", rev: current, ownedItems: prev.data.ownedItems ?? [], haveAmounts: prev.data.haveAmounts ?? {}, spending: spendingOf(prev.data), scenarioDays: Math.max(14, prev.data.scenarioDays), waterFilter: prev.data.waterFilter, shortOnSpace: isShortOnSpace(prev.data), rawLand: usesRawLand(prev.data) }, 409);
    // Consent stays as it was; if the Terms changed since, the household re-confirms through Change my answers.
    if (!consentStillValid(prev.data, plan.consent)) return json({ error: "consent" }, 409);

    const [{ constants, version }, catalog] = await Promise.all([loadConstants(), store.listCatalog()]);
    const known = new Set(catalog.filter((c) => c.active).map((c) => c.id));
    // An item an admin has since retired is dropped quietly (it can't be offered anyway); a new unknown id is refused.
    const stored = new Set(prev.data.ownedItems ?? []);
    const asked = [...new Set(body.data.ownedItems)];
    if (asked.some((x) => !known.has(x) && !stored.has(x))) return err("Unknown item");
    const ownedItems = asked.filter((x) => known.has(x)).sort();
    // Amounts: only for known items (or "food"), and 0 means none. A line that is fully owned needs no amount.
    const haveAmounts = Object.fromEntries(
      Object.entries(body.data.haveAmounts ?? prev.data.haveAmounts ?? {}).filter(([k, v]) => v > 0 && (k === "food" || known.has(k)) && !ownedItems.includes(k)),
    );
    // The duration question is gone: plans cover 2 weeks unless the household chose Go further (30 or 90 days). An old
    // 3-day answer becomes 2 weeks; old 30 and 90-day answers keep their Go further horizon.
    const scenarioDays = body.data.scenarioDays ?? (Math.max(14, prev.data.scenarioDays) as 14 | 30 | 90);
    const answers = { ...prev.data, ownedItems, haveAmounts, scenarioDays, ...(body.data.spending ? { spending: body.data.spending } : {}), ...(body.data.waterFilter ? { waterFilter: body.data.waterFilter } : {}),
      // Raw land: on needs the permission tick; off clears both.
      ...(body.data.rawLand === undefined ? {} : { rawLand: body.data.rawLand, rawLandPermission: body.data.rawLand }),
      // The switch: on is one flag; off also clears an old "very limited" or "none" storage answer, so it really turns off.
      ...(body.data.shortOnSpace === undefined
        ? {}
        : { shortOnSpace: body.data.shortOnSpace, ...(body.data.shortOnSpace || !(prev.data.storage.includes("limited") || prev.data.storage.includes("none")) ? {} : { storage: deriveStorage(prev.data) }) }), horizonMoved: prev.data.scenarioDays < 14 || prev.data.horizonMoved ? (true as const) : undefined };
    // The model only rewords section summaries; a tap shouldn't wait for it, so a live rebuild uses the template wording.
    const r = await generatePlan(answers, constants, catalog, { useLlm: false });
    // Conditional save: only if the plan is still at the version the client saw (a column in Postgres, one transaction in
    // the file store). Another request that got there first makes this one a stale 409, whichever server handled it.
    const saved = await store.replacePlan(plan.id, { computed_quantities: { ...r.computed, constantsVersion: version }, plan: r.document, writer: r.document.writer }, current);
    if (!saved) {
      const latest = await store.getPlan(plan.id);
      const src = await store.getQuestionnaire(plan.questionnaire_id);
      const a2 = AnswersSchema.safeParse(src?.answers);
      return json({ error: "stale", rev: revOf(latest), ownedItems: a2.success ? (a2.data.ownedItems ?? []) : [], haveAmounts: a2.success ? (a2.data.haveAmounts ?? {}) : {}, ...(a2.success ? { spending: spendingOf(a2.data), scenarioDays: Math.max(14, a2.data.scenarioDays), waterFilter: a2.data.waterFilter, shortOnSpace: isShortOnSpace(a2.data), rawLand: usesRawLand(a2.data) } : {}) }, 409);
    }
    // The plan is the source of truth for what the household sees; the questionnaire keeps the answers for the next rebuild.
    await store.updateQuestionnaire(source.id, { answers });
    const rev = current + 1;
    return json({ ok: true, rev, ownedItems, haveAmounts, spending: spendingOf(answers), scenarioDays, waterFilter: answers.waterFilter, shortOnSpace: isShortOnSpace(answers), rawLand: usesRawLand(answers), horizonMoved: answers.horizonMoved === true });
  });
}
