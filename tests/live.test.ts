import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { PATHWAY_BASE } from "./fixtures/pathwayVariants";
import { buildPlan } from "./helpers/build";
import type { Answers } from "@/lib/answers/schema";
import type { PlanDocument } from "@/lib/plan/document";

/**
 * PR 1, the live plan. "I have this" is an answer to the rules engine: the same plan is rebuilt in place, ticks and
 * consent stay, and a stale copy is rejected so two quick taps never overwrite each other. Checking a step off
 * never changes the plan.
 */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => {} }));

const ORIGIN = "http://test.local";
process.env.READYPLAN_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-live-"));
process.env.APP_URL = ORIGIN;

type Handler = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
let recompute: Record<string, Handler>;
let checks: Record<string, Handler>;
let store: typeof import("@/lib/server/store/file").fileStore;
let session: typeof import("@/lib/server/session");
let planId: string;
let qId: string;
const NONCE = "nonce-live";

const as = (nonce: string | null) => {
  jar.clear();
  if (nonce) jar.set("rp_session", session.encodeSession({ uid: "", nonce, scope: "anon", exp: Date.now() + 3600_000 }));
};
const post = (id: string, body: unknown, origin = ORIGIN) =>
  recompute.POST(new Request(`${ORIGIN}/x`, { method: "POST", headers: { "content-type": "application/json", host: "test.local", ...(origin ? { origin } : {}) }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const doc = async () => (await store.getPlan(planId))!.plan as PlanDocument;
const gearIds = async () => (await doc()).overview!.gear.map((g) => g.itemId);
const revNow = async () => (await store.getPlan(planId))!.version ?? 0;

beforeAll(async () => {
  ({ fileStore: store } = await import("@/lib/server/store/file"));
  session = await import("@/lib/server/session");
  const { TERMS_VERSION } = await import("@/lib/legal");
  const answers = { ...PATHWAY_BASE, adults: 2 } as Answers;
  const built = await buildPlan(answers);
  const q = await store.createQuestionnaire({ user_id: null, session_nonce: NONCE, answers, complete: true, version: 2 });
  const p = await store.createPlan({
    questionnaire_id: q.id, user_id: null, computed_quantities: built.computed, plan: built.document, pdf_url: null, emailed_at: null, writer: "template",
    consent: { termsVersion: TERMS_VERSION, termsAcceptedAt: "2026-11-01T00:00:00.000Z", healthDataConsentAt: null },
  });
  qId = q.id;
  planId = p.id;
  recompute = (await import("@/app/api/plans/[id]/recompute/route")) as unknown as Record<string, Handler>;
  checks = (await import("@/app/api/plans/[id]/checks/route")) as unknown as Record<string, Handler>;
});

describe("the engine: what someone owns is never offered again", () => {
  it("an owned item leaves the shopping list and the total, and shows under 'owned'", async () => {
    const base = await buildPlan({ ...PATHWAY_BASE });
    const id = base.computed.budget.picks.find((p) => !p.item.group)!.item.id;
    const owned = await buildPlan({ ...PATHWAY_BASE, ownedItems: [id] });
    const all = (r: typeof base) => [...r.computed.budget.picks, ...r.computed.budget.deferred].map((p) => p.item.id);
    expect(all(base)).toContain(id);
    expect(all(owned)).not.toContain(id);
    expect(owned.document.overview!.gear.map((g) => g.itemId)).not.toContain(id);
    expect(owned.document.overview!.owned!.map((o) => o.itemId)).toEqual([id]);
    expect(owned.computed.budget.totalMid).toBeLessThan(base.computed.budget.totalMid);
  });
  it("owning one container of a slot covers the whole slot, at every level", async () => {
    for (const level of ["essential", "standard", "premium"] as const) {
      const r = await buildPlan({ ...PATHWAY_BASE, gearChoices: { water: level }, ownedItems: ["water-jug"] });
      const ids = [...r.computed.budget.picks, ...r.computed.budget.deferred].map((p) => p.item.id);
      expect(ids.filter((i) => i.startsWith("water-") && !["water-tablets"].includes(i)), level).toEqual([]);
      expect(r.computed.budget.slots.find((s) => s.group === "water")).toBeUndefined();
    }
  });
  it("the checklist ticks are not an answer: the same answers give the same plan", async () => {
    const a = await buildPlan({ ...PATHWAY_BASE });
    const b = await buildPlan({ ...PATHWAY_BASE, ownedItems: [] });
    expect(JSON.stringify(b.document)).toEqual(JSON.stringify(a.document));
  });
  it("every catalog item can be owned without breaking the plan", async () => {
    for (const it of SEED_CATALOG.filter((i) => i.active)) {
      const r = await buildPlan({ ...PATHWAY_BASE, ownedItems: [it.id] });
      const ids = [...r.computed.budget.picks, ...r.computed.budget.deferred].map((p) => p.item.id);
      expect(ids, it.id).not.toContain(it.id);
    }
  });
});

describe("POST /api/plans/[id]/recompute", () => {
  it("rebuilds the same plan in place; ticks, owner and consent stay; the version goes up", async () => {
    as(NONCE);
    await store.updatePlan(planId, { checks: { "week-1": true } });
    const before = await store.getPlan(planId);
    const target = (await gearIds()).find((i) => !i.startsWith("water-") && i !== "food-buckets")!;
    const res = await post(planId, { rev: 0, ownedItems: [target] });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, rev: 1, ownedItems: [target] });
    const after = (await store.getPlan(planId))!;
    expect(after.id).toBe(planId);
    expect(after.checks).toEqual({ "week-1": true });
    expect(after.consent).toEqual(before!.consent);
    expect(after.user_id).toBeNull();
    expect(await revNow()).toBe(1);
    expect(await gearIds()).not.toContain(target);
    expect((await doc()).overview!.owned!.map((o) => o.itemId)).toEqual([target]);
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ ownedItems: [target] });
    // un-owning brings it back
    expect((await post(planId, { rev: 1, ownedItems: [] })).status).toBe(200);
    expect(await gearIds()).toContain(target);
  });

  it("checking a step off never rebuilds or changes the plan", async () => {
    as(NONCE);
    const before = JSON.stringify((await store.getPlan(planId))!.plan);
    const rev = await revNow();
    const res = await checks.PUT(new Request(`${ORIGIN}/x`, { method: "PUT", headers: { "content-type": "application/json", host: "test.local", origin: ORIGIN }, body: JSON.stringify({ checks: { "week-2": true, "got-radio": true } }) }), { params: Promise.resolve({ id: planId }) });
    expect(res.status).toBe(200);
    expect(JSON.stringify((await store.getPlan(planId))!.plan)).toBe(before);
    expect(await revNow()).toBe(rev);
  });

  it("a stale copy is rejected with the latest version and list, and nothing is saved", async () => {
    as(NONCE);
    const rev = await revNow();
    const owned = ((await store.getQuestionnaire(qId))!.answers as Answers).ownedItems ?? [];
    const planBefore = JSON.stringify((await store.getPlan(planId))!.plan);
    const res = await post(planId, { rev: rev - 1, ownedItems: ["radio"] });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "stale", rev, ownedItems: owned, haveAmounts: {}, spending: "standard", scenarioDays: 14, waterFilter: "none", shortOnSpace: false, rawLand: false });
    expect(JSON.stringify((await store.getPlan(planId))!.plan)).toBe(planBefore);
    expect(await revNow()).toBe(rev);
  });

  it("two quick taps never overwrite each other: the second retries on the latest list and both end up owned", async () => {
    as(NONCE);
    const gear = (await gearIds()).filter((i) => !i.startsWith("water-"));
    const [x, y] = [gear[0], gear[1]];
    const rev = await revNow();
    const start = ((await store.getQuestionnaire(qId))!.answers as Answers).ownedItems ?? [];
    // Both taps were made against the same copy (same rev).
    const [r1, r2] = await Promise.all([post(planId, { rev, ownedItems: [...start, x] }), post(planId, { rev, ownedItems: [...start, y] })]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const loser = r1.status === 409 ? r2 : r1;
    void loser;
    const rejected = r1.status === 409 ? r1 : r2;
    const latest = (await rejected.json()) as { rev: number; ownedItems: string[] };
    expect(latest.rev).toBe(rev + 1);
    const mine = r1.status === 409 ? x : y;
    // The client re-applies its change on the latest list and retries.
    const retry = await post(planId, { rev: latest.rev, ownedItems: [...latest.ownedItems, mine] });
    expect(retry.status).toBe(200);
    const final = ((await store.getQuestionnaire(qId))!.answers as Answers).ownedItems ?? [];
    expect(final).toEqual([...new Set([...start, x, y])].sort());
    const ids = await gearIds();
    expect(ids).not.toContain(x);
    expect(ids).not.toContain(y);
    expect(await revNow()).toBe(rev + 2);
  });

  it("refuses other browsers, other sites, bad bodies and unknown items; changes nothing", async () => {
    const rev = await revNow();
    const before = JSON.stringify((await store.getPlan(planId))!.plan);
    as("someone-else");
    expect((await post(planId, { rev, ownedItems: [] })).status).toBe(404);
    as(null);
    expect((await post(planId, { rev, ownedItems: [] })).status).toBe(404);
    as(NONCE);
    expect((await post(planId, { rev, ownedItems: [] }, "https://evil.example")).status).toBe(403);
    expect((await post("not-a-plan", { rev, ownedItems: [] })).status).toBe(404);
    expect((await post(planId, { rev: -1, ownedItems: [] })).status).toBe(400);
    expect((await post(planId, { rev, ownedItems: ["Not Valid!"] })).status).toBe(400);
    expect((await post(planId, { rev, ownedItems: ["no-such-item"] })).status).toBe(400);
    expect(JSON.stringify((await store.getPlan(planId))!.plan)).toBe(before);
    expect(await revNow()).toBe(rev);
  });

  it("an item retired from the catalog after it was ticked is dropped quietly, not a reason to refuse every later change", async () => {
    as(NONCE);
    const q = (await store.getQuestionnaire(qId))!;
    await store.updateQuestionnaire(qId, { answers: { ...(q.answers as Answers), ownedItems: ["retired-item"] } });
    const rev = await revNow();
    const res = await post(planId, { rev, ownedItems: ["retired-item", "radio"] });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ownedItems: ["radio"] });
    // a brand-new unknown id is still refused
    expect((await post(planId, { rev: rev + 1, ownedItems: ["radio", "never-existed"] })).status).toBe(400);
  });

  it("partial amounts: saved with the plan, never negative, dropped for items that are fully owned; stale answers carry them", async () => {
    as(NONCE);
    const rev = await revNow();
    const gear = (await doc()).overview!.gear.find((g) => (g.need ?? g.qty) >= 2 && !g.itemId.startsWith("water-"))!;
    const res = await post(planId, { rev, ownedItems: [], haveAmounts: { [gear.itemId]: 1, food: 5, "not-an-item": 2, radio: 0 } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ haveAmounts: { [gear.itemId]: 1, food: 5 } });
    const line = (await doc()).overview!.gear.find((g) => g.itemId === gear.itemId)!;
    expect(line).toMatchObject({ need: gear.need ?? gear.qty, have: 1, qty: (gear.need ?? gear.qty) - 1 });
    const stale = await post(planId, { rev, ownedItems: [], haveAmounts: {} });
    expect(await stale.json()).toMatchObject({ error: "stale", haveAmounts: { [gear.itemId]: 1, food: 5 } });
    // omitting haveAmounts keeps what is stored; a huge or negative number is refused
    expect((await post(planId, { rev: rev + 1, ownedItems: [] })).status).toBe(200);
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ haveAmounts: { [gear.itemId]: 1, food: 5 } });
    expect((await post(planId, { rev: rev + 2, ownedItems: [], haveAmounts: { radio: -1 } })).status).toBe(400);
    expect((await post(planId, { rev: rev + 2, ownedItems: [], haveAmounts: { radio: 99999 } })).status).toBe(400);
    // a full tick replaces an amount
    expect((await post(planId, { rev: rev + 2, ownedItems: [gear.itemId], haveAmounts: { [gear.itemId]: 1 } })).status).toBe(200);
    expect((await store.getQuestionnaire(qId))!.answers).not.toHaveProperty("haveAmounts.co-alarm");
    expect((await doc()).overview!.owned!.map((o) => o.itemId)).toContain(gear.itemId);
    await post(planId, { rev: rev + 3, ownedItems: [], haveAmounts: {} });
  });

  it("Spending level and Go further: saved with the same version check; 3 days becomes 2 weeks; stale answers carry them", async () => {
    as(NONCE);
    let rev = await revNow();
    const base = (await store.getQuestionnaire(qId))!.answers as Answers;
    await store.updateQuestionnaire(qId, { answers: { ...base, scenarioDays: 3 } }); // an old 3-day answer
    let res = await post(planId, { rev, ownedItems: [], spending: "premium" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ spending: "premium", scenarioDays: 14, horizonMoved: true }); // the one-time note
    expect((await doc()).overview!.budget!.label).toBe("Premium");
    expect((await doc()).overview!.stages!.map((x) => x.key)).toEqual(["d3", "w2", "far"]);
    rev++;
    res = await post(planId, { rev, ownedItems: [], scenarioDays: 90 });
    expect(await res.json()).toMatchObject({ spending: "premium", scenarioDays: 90, horizonMoved: true }); // stays set; the household dismisses the note
    expect((await doc()).overview!.stages!.map((x) => x.key)).toEqual(["d3", "w2", "far"]);
    rev++;
    // omitting both keeps what is stored; a stale request is told what is stored
    expect((await post(planId, { rev, ownedItems: [] })).status).toBe(200);
    rev++;
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ spending: "premium", scenarioDays: 90 });
    const stale = await post(planId, { rev: rev - 1, ownedItems: [], spending: "essential" });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ error: "stale", spending: "premium", scenarioDays: 90 });
    // only the offered values
    expect((await post(planId, { rev, ownedItems: [], spending: "luxury" })).status).toBe(400);
    expect((await post(planId, { rev, ownedItems: [], scenarioDays: 3 })).status).toBe(400);
    expect((await post(planId, { rev, ownedItems: [], scenarioDays: 7 })).status).toBe(400);
    // back to the defaults for the tests after this one
    expect((await post(planId, { rev, ownedItems: [], spending: "standard", scenarioDays: 14 })).status).toBe(200);
  });

  it("the water filter (Water card): saved with the same version check; a filter you own is never sold", async () => {
    as(NONCE);
    const fixed = (await store.getQuestionnaire(qId))!.answers as Answers;
    await store.updateQuestionnaire(qId, { answers: { ...fixed, scenarioDays: 30 } }); // a long scenario, so the filter slot is offered
    let rev = await revNow();
    const filters = async () => ((await store.getPlan(planId))!.computed_quantities as { budget: { slots: { group: string }[] } }).budget.slots.some((s) => s.group === "filter");
    let res = await post(planId, { rev, ownedItems: [], waterFilter: "none" });
    expect(await res.json()).toMatchObject({ waterFilter: "none" });
    expect(await filters()).toBe(true);
    for (const wf of ["household", "both"] as const) {
      rev++;
      res = await post(planId, { rev, ownedItems: [], waterFilter: wf });
      expect(await res.json()).toMatchObject({ waterFilter: wf });
      expect(await filters(), wf).toBe(false);
    }
    rev++;
    res = await post(planId, { rev, ownedItems: [], waterFilter: "personal" });
    expect(await filters()).toBe(true); // a personal filter never stands in for the household filter
    rev++;
    expect((await post(planId, { rev, ownedItems: [], waterFilter: "fridge" })).status).toBe(400);
    const stale = await post(planId, { rev: rev - 1, ownedItems: [], waterFilter: "none" });
    expect(await stale.json()).toMatchObject({ error: "stale", waterFilter: "personal" });
    expect((await post(planId, { rev, ownedItems: [] })).status).toBe(200); // omitted keeps it
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ waterFilter: "personal" });
    rev++;
    await post(planId, { rev, ownedItems: [], waterFilter: "none", scenarioDays: 14 });
  });

  it("Short on space (replaces the storage question): saved with the version check; off also clears an old 'very limited' answer", async () => {
    as(NONCE);
    let rev = await revNow();
    const before = (await store.getQuestionnaire(qId))!.answers as Answers;
    await store.updateQuestionnaire(qId, { answers: { ...before, storage: ["limited"], shortOnSpace: undefined } }); // an old answer
    const ids = async () => [...((await store.getPlan(planId))!.computed_quantities as { budget: { picks: { item: { id: string } }[] } }).budget.picks].map((p) => p.item.id);
    let res = await post(planId, { rev, ownedItems: [] });
    expect(await res.json()).toMatchObject({ shortOnSpace: true }); // old answers count as on
    expect(await ids()).toContain("water-compact-brick");
    rev++;
    res = await post(planId, { rev, ownedItems: [], shortOnSpace: false });
    expect(await res.json()).toMatchObject({ shortOnSpace: false });
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ shortOnSpace: false, storage: expect.not.arrayContaining(["limited"]) });
    expect(await ids()).not.toContain("water-compact-brick");
    rev++;
    res = await post(planId, { rev, ownedItems: [], shortOnSpace: true });
    expect(await res.json()).toMatchObject({ shortOnSpace: true });
    expect(await ids()).toContain("water-compact-brick");
    rev++;
    const stale = await post(planId, { rev: rev - 1, ownedItems: [], shortOnSpace: false });
    expect(await stale.json()).toMatchObject({ error: "stale", shortOnSpace: true });
    expect((await post(planId, { rev, ownedItems: [], shortOnSpace: "yes" })).status).toBe(400);
    await post(planId, { rev, ownedItems: [], shortOnSpace: false });
  });

  it("Raw land add-on: needs the permission tick; never public land; off clears both; older raw-land answers count", async () => {
    as(NONCE);
    let rev = await revNow();
    const tags = async () => ((await store.getPlan(planId))!.computed_quantities as { tags: string[] }).tags;
    // without the permission tick the request is refused and nothing changes
    expect((await post(planId, { rev, ownedItems: [], rawLand: true })).status).toBe(400);
    expect((await post(planId, { rev, ownedItems: [], rawLand: true, rawLandPermission: false })).status).toBe(400);
    expect(await tags()).not.toContain("raw_land");
    expect(await revNow()).toBe(rev);
    let res = await post(planId, { rev, ownedItems: [], rawLand: true, rawLandPermission: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ rawLand: true });
    expect(await tags()).toContain("raw_land");
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ rawLand: true, rawLandPermission: true });
    rev++;
    const stale = await post(planId, { rev: rev - 1, ownedItems: [], rawLand: false });
    expect(await stale.json()).toMatchObject({ error: "stale", rawLand: true });
    res = await post(planId, { rev, ownedItems: [], rawLand: false });
    expect(await res.json()).toMatchObject({ rawLand: false });
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ rawLand: false, rawLandPermission: false });
    expect(await tags()).not.toContain("raw_land");
    rev++;
    // omitting it keeps what is stored
    expect((await post(planId, { rev, ownedItems: [] })).status).toBe(200);
    expect((await store.getQuestionnaire(qId))!.answers).toMatchObject({ rawLand: false });
  });

  it("the PDF and fridge routes: short plan by default, the full plan with ?full=1, and the shopping list follows the saved stage choice", async () => {
    as(NONCE);
    const pdfRoute = (await import("@/app/api/plans/[id]/pdf/route")) as unknown as { GET: (r: Request, c: { params: Promise<{ id: string }> }) => Promise<Response> };
    const fridge = (await import("@/app/api/plans/[id]/checklist/route")) as unknown as { GET: (r: Request, c: { params: Promise<{ id: string }> }) => Promise<Response> };
    const { pageTexts } = await import("./helpers/pdfText");
    const get = (h: typeof pdfRoute, q = "") => h.GET(new Request(`${ORIGIN}/x${q}`), { params: Promise.resolve({ id: planId }) });
    const words = async (res: Response) => (await pageTexts(new Uint8Array(await res.arrayBuffer()))).join(" ");
    const short = await get(pdfRoute);
    expect(short.headers.get("content-disposition")).toContain("report-short");
    const shortPages = (await pageTexts(new Uint8Array(await short.clone().arrayBuffer()))).length;
    expect(shortPages).toBeLessThanOrEqual(13);
    expect(await words(short)).toContain("Shopping list: 2 weeks"); // the default stage
    const full = await get(pdfRoute, "?full=1");
    expect(full.headers.get("content-disposition")).toContain("report-full");
    expect((await pageTexts(new Uint8Array(await full.arrayBuffer()))).length).toBeGreaterThan(shortPages * 2);
    // the household picks 3 days on the dashboard (saved with the ticks): the PDF and the fridge sheet follow
    await store.updatePlan(planId, { checks: { "stage-d3": true } });
    expect(await words(await get(pdfRoute))).toContain("Shopping list: 3 days");
    expect(await words(await get(fridge))).toContain("Your shopping list (3 days)");
    await store.updatePlan(planId, { checks: {} });
    // another browser still gets nothing
    as("someone-else");
    expect((await get(pdfRoute)).status).toBe(404);
    expect((await get(pdfRoute, "?full=1")).status).toBe(404);
    as(NONCE);
  }, 120_000);

  it("does not rebuild under a consent that no longer covers the plan", async () => {
    as(NONCE);
    const plan = (await store.getPlan(planId))!;
    await store.updatePlan(planId, {});
    const rev = await revNow();
    const { fileStore } = await import("@/lib/server/store/file");
    // an older Terms version on the record
    const q = await fileStore.createQuestionnaire({ user_id: null, session_nonce: NONCE, answers: (await store.getQuestionnaire(qId))!.answers, complete: true, version: 2 });
    const old = await fileStore.createPlan({ questionnaire_id: q.id, user_id: null, computed_quantities: plan.computed_quantities, plan: plan.plan, pdf_url: null, emailed_at: null, writer: "template", consent: { termsVersion: "1999-01-01", termsAcceptedAt: "1999-01-01T00:00:00.000Z", healthDataConsentAt: null } });
    const res = await post(old.id, { rev: 0, ownedItems: [] });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "consent" });
  });
});
