import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * The 30-day clock for plans with no confirmed email counts from the last time the plan was used, not from the last
 * answer change (Privacy and Terms: "30 days after you last used it"). Every way into a plan goes through loadPlanFor,
 * which records the visit (Store.touchQuestionnaire). The 12-month email-record purge is a separate rule and not touched.
 */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => {} }));

const DAY = 86_400_000;
const ORIGIN = "http://test.local";
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-retention-"));
process.env.READYPLAN_DATA_DIR = DIR;
process.env.APP_URL = ORIGIN;
process.env.CRON_SECRET = "retention-secret";

type Store = typeof import("@/lib/server/store/file").fileStore;
let store: Store;
let encodeSession: (s: { uid: string; nonce: string; scope: "anon" | "draft" | "full"; exp: number }) => string;
let loadPlanFor: typeof import("@/lib/server/access").loadPlanFor;
let built: Awaited<ReturnType<typeof import("./helpers/build").buildPlan>>;

/** Pretend the questionnaire was last written `days` ago. */
function age(qid: string, days: number) {
  const file = path.join(DIR, "db.json");
  const db = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const q of db.questionnaires) if (q.id === qid) q.updated_at = new Date(Date.now() - days * DAY).toISOString();
  fs.writeFileSync(file, JSON.stringify(db));
}
async function anonPlan(nonce: string) {
  const q = await store.createQuestionnaire({ user_id: null, session_nonce: nonce, answers: {}, complete: true, version: 2 });
  const p = await store.createPlan({ questionnaire_id: q.id, user_id: null, computed_quantities: built.computed, plan: built.document, pdf_url: null, emailed_at: null, writer: "template", consent: null });
  return { q, p, session: { uid: "", nonce, scope: "anon" as const, exp: Date.now() + 3600_000 } };
}
const cronGet = async () => (await import("@/app/api/cron/emails/route")).GET(new Request(`${ORIGIN}/api/cron/emails`, { headers: { authorization: "Bearer retention-secret" } }));

beforeAll(async () => {
  store = (await import("@/lib/server/store/file")).fileStore;
  ({ encodeSession } = await import("@/lib/server/session"));
  ({ loadPlanFor } = await import("@/lib/server/access"));
  built = await (await import("./helpers/build")).buildPlan();
}, 60_000);

describe("30-day deletion counts from last use", () => {
  it("an untouched plan is still deleted after 30 days", async () => {
    const { q } = await anonPlan("n-untouched");
    age(q.id, 31);
    await store.deleteStaleAnonQuestionnaires(30);
    expect(await store.getQuestionnaire(q.id)).toBeNull();
  });

  it("a plan opened on day 29 survives the purge", async () => {
    const { q, p, session } = await anonPlan("n-opened");
    age(q.id, 29);
    await loadPlanFor({ ...session, exp: Date.now() + 3600_000 }, p.id);
    const after = (await store.getQuestionnaire(q.id))!;
    expect(Date.now() - Date.parse(after.updated_at)).toBeLessThan(DAY);
    await store.deleteStaleAnonQuestionnaires(1); // anything older than a day goes: this one must stay
    expect(await store.getQuestionnaire(q.id)).not.toBeNull();
  });

  it("each kind of use resets the clock: check-offs, inventory, communications plan, recompute", async () => {
    const { COMMS_IDS } = await import("@/lib/plan/comms");
    const checks = await import("@/app/api/plans/[id]/checks/route");
    const comms = await import("@/app/api/plans/[id]/comms/route");
    const inventory = await import("@/app/api/plans/[id]/inventory/route");
    process.env.ACCOUNTS_ENABLED = "true";
    const call = async (h: (r: Request, c: { params: Promise<{ id: string }> }) => Promise<Response>, method: string, planId: string, body: unknown) =>
      h(new Request(`${ORIGIN}/x`, { method, headers: { "content-type": "application/json", host: "test.local", origin: ORIGIN }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: planId }) });
    const uses: [string, (planId: string) => Promise<Response>][] = [
      ["check-off", (id) => call(checks.PUT, "PUT", id, { checks: { "do-1": true } })],
      ["communications plan", (id) => call(comms.PUT as never, "PUT", id, { rev: 0, fields: { [COMMS_IDS[0]]: "Pat" } })],
      ["inventory", (id) => call(inventory.PUT as never, "PUT", id, { inventory: { radio: { status: "have" } } })],
    ];
    for (const [label, use] of uses) {
      const { q, p, session } = await anonPlan(`n-${label}`);
      jar.clear();
      jar.set("rp_session", encodeSession({ ...session, exp: Date.now() + 3600_000 }));
      age(q.id, 29);
      await use(p.id);
      const after = (await store.getQuestionnaire(q.id))!;
      expect(Date.now() - Date.parse(after.updated_at), label).toBeLessThan(DAY);
    }
  });

  it("someone with no access doesn't keep a plan alive", async () => {
    const { q, p } = await anonPlan("n-owner");
    age(q.id, 29);
    expect(await loadPlanFor({ uid: "", nonce: "someone-else", scope: "anon", exp: Date.now() + 3600_000 }, p.id)).toBeNull();
    expect(await loadPlanFor(null, p.id)).toBeNull();
    const after = (await store.getQuestionnaire(q.id))!;
    expect(Date.now() - Date.parse(after.updated_at)).toBeGreaterThan(28 * DAY);
  });

  it("the clock is written at most once an hour", async () => {
    const { q, p, session } = await anonPlan("n-throttle");
    await loadPlanFor(session, p.id);
    const first = (await store.getQuestionnaire(q.id))!.updated_at;
    await loadPlanFor(session, p.id);
    expect((await store.getQuestionnaire(q.id))!.updated_at).toBe(first);
  });

  it("the cron job keeps an unconfirmed email's plan that was used on day 29, and deletes one that wasn't", async () => {
    const mkUser = (email: string) => store.createUser({ email, consent_at: new Date().toISOString(), double_opt_in_at: null, unsubscribed_at: null, followups_opt_in: false });
    const used = await mkUser("used@example.com");
    const idle = await mkUser("idle@example.com");
    const plans: Record<string, { q: string; p: string; nonce: string }> = {};
    for (const [key, u] of [["used", used], ["idle", idle]] as const) {
      const q = await store.createQuestionnaire({ user_id: u.id, session_nonce: `n-${key}`, answers: {}, complete: true, version: 2 });
      const p = await store.createPlan({ questionnaire_id: q.id, user_id: u.id, computed_quantities: built.computed, plan: built.document, pdf_url: null, emailed_at: null, writer: "template", consent: null });
      plans[key] = { q: q.id, p: p.id, nonce: `n-${key}` };
      age(q.id, 29);
    }
    // Both sign-ups and plans are 31 days old; only one plan is opened on day 29.
    const file = path.join(DIR, "db.json");
    const db = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const u of db.users) if (u.id === used.id || u.id === idle.id) u.created_at = new Date(Date.now() - 31 * DAY).toISOString();
    for (const p of db.plans) if (p.id === plans.used.p || p.id === plans.idle.p) p.created_at = new Date(Date.now() - 31 * DAY).toISOString();
    for (const q of db.questionnaires) if (q.id === plans.idle.q) q.updated_at = new Date(Date.now() - 31 * DAY).toISOString();
    fs.writeFileSync(file, JSON.stringify(db));
    expect(await loadPlanFor({ uid: "", nonce: plans.used.nonce, scope: "anon", exp: Date.now() + 3600_000 }, plans.used.p)).not.toBeNull();
    expect((await cronGet()).status).toBe(200);
    expect(await store.getUser(used.id)).not.toBeNull();
    expect(await store.getUser(idle.id)).toBeNull();
  });
});

describe("the last-used write never fails a plan read", () => {
  it("a throwing touch still returns the plan, and logs only a fixed tag and the error name", async () => {
    const { p, session } = await anonPlan("n-touch-fails");
    const touch = vi.spyOn(store, "touchQuestionnaire").mockRejectedValue(new Error(`db down for ${p.id} ${session.nonce} a@b.co`));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const got = await loadPlanFor(session, p.id);
      expect(got?.id).toBe(p.id);
      expect(touch).toHaveBeenCalled();
      const logged = warn.mock.calls.flat().join(" ");
      expect(logged).toContain("[plan] last-used write failed");
      for (const secret of [p.id, session.nonce, "a@b.co", "db down"]) expect(logged).not.toContain(secret);
    } finally {
      touch.mockRestore();
      warn.mockRestore();
    }
  });

  it("a failing plan read still fails", async () => {
    const { p, session } = await anonPlan("n-read-fails");
    const get = vi.spyOn(store, "getPlan").mockRejectedValue(new Error("read failed"));
    try {
      await expect(loadPlanFor(session, p.id)).rejects.toThrow("read failed");
    } finally {
      get.mockRestore();
    }
  });
});
