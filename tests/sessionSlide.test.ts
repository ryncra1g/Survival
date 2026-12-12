import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * The browser cookie follows real use: a plan used on day 29 still opens on day 35. Only anonymous and draft sessions slide,
 * at most once a day, never past MAX_SESSION_DAYS from when the session was made, and only after the plan's own access check passes.
 */
const jar = new Map<string, string>();
let sets = 0;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => { sets++; jar.set(n, v); },
    delete: (n: string) => void jar.delete(n),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.31" }),
}));

const DAY = 86_400_000;
const T0 = new Date("2026-12-01T12:00:00Z").getTime();
process.env.READYPLAN_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-slide-"));
process.env.APP_URL = "http://test.local";

let S: typeof import("@/lib/server/session");
let loadPlanFor: typeof import("@/lib/server/access").loadPlanFor;
let store: typeof import("@/lib/server/store/file").fileStore;
let planId: string;
const at = (days: number, hours = 0) => vi.setSystemTime(T0 + days * DAY + hours * 3_600_000);
const current = () => S.decodeSession(jar.get("rp_session"));

beforeAll(async () => {
  S = await import("@/lib/server/session");
  ({ loadPlanFor } = await import("@/lib/server/access"));
  store = (await import("@/lib/server/store/file")).fileStore;
  const { buildPlan } = await import("./helpers/build");
  const built = await buildPlan();
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  await S.setSession("", "anon", "nonce-slide");
  const q = await store.createQuestionnaire({ user_id: null, session_nonce: "nonce-slide", answers: {}, complete: true, version: 2 });
  planId = (await store.createPlan({ questionnaire_id: q.id, user_id: null, computed_quantities: built.computed, plan: built.document, pdf_url: null, emailed_at: null, writer: "template", consent: null })).id;
}, 120_000);
afterEach(() => { sets = 0; });

describe("a session that is used keeps working; one that isn't ends at 30 days", () => {
  it("unused: valid on day 29, invalid on day 31", () => {
    at(29);
    expect(current()).not.toBeNull();
    at(31);
    expect(current()).toBeNull();
  });

  it("used on day 29: still valid on day 35, same nonce and scope", async () => {
    at(29);
    expect(await loadPlanFor(current(), planId)).not.toBeNull();
    expect(sets).toBe(1);
    at(35);
    const s = current();
    expect(s).not.toBeNull();
    expect(s!.nonce).toBe("nonce-slide");
    expect(s!.scope).toBe("anon");
    expect(s!.uid).toBe("");
    expect(await loadPlanFor(s, planId)).not.toBeNull(); // and the plan still opens with it
  });

  it("the cookie is re-issued at most once a day", async () => {
    at(36); // 7 days after the last renewal
    await loadPlanFor(current(), planId);
    expect(sets).toBe(1);
    sets = 0;
    for (let i = 0; i < 5; i++) await loadPlanFor(current(), planId); // five more uses in the same hour
    at(36, 23);
    await loadPlanFor(current(), planId); // 23 hours later
    expect(sets).toBe(0);
    at(37, 1); // more than a day after the renewal
    await loadPlanFor(current(), planId);
    expect(sets).toBe(1);
  });
});

describe("the hard limits stay", () => {
  it("never goes past 90 days from creation, however often it is used", async () => {
    // Used every other day from day 37 on.
    for (let d = 39; d <= 89; d += 2) {
      at(d);
      expect(await loadPlanFor(current(), planId)).not.toBeNull();
    }
    at(89);
    expect(current()!.exp).toBeLessThanOrEqual(T0 + S.MAX_SESSION_DAYS * DAY);
    at(90, 1);
    expect(current()).toBeNull(); // 90 days after creation: signed out, whatever the use
    expect(await loadPlanFor(current(), planId)).toBeNull();
  });

  it("a cookie whose exp runs past the cap is still refused after the cap", () => {
    at(0);
    const forged = S.encodeSession({ uid: "", nonce: "n", scope: "anon", exp: T0 + 200 * DAY, iat: T0, ren: T0 });
    at(91);
    expect(S.decodeSession(forged)).toBeNull();
  });

  it("a wrong-browser visit changes nothing", async () => {
    at(0);
    await S.setSession("", "anon", "nonce-slide-2");
    const q = await store.createQuestionnaire({ user_id: null, session_nonce: "nonce-owner", answers: {}, complete: true, version: 2 });
    const { buildPlan } = await import("./helpers/build");
    const built = await buildPlan();
    const p = await store.createPlan({ questionnaire_id: q.id, user_id: null, computed_quantities: built.computed, plan: built.document, pdf_url: null, emailed_at: null, writer: "template", consent: null });
    const before = jar.get("rp_session");
    const qBefore = (await store.getQuestionnaire(q.id))!.last_used_at;
    at(29);
    sets = 0;
    expect(await loadPlanFor(current(), p.id)).toBeNull(); // not this browser's plan
    expect(await loadPlanFor(null, p.id)).toBeNull();
    expect(sets).toBe(0);
    expect(jar.get("rp_session")).toBe(before);
    expect((await store.getQuestionnaire(q.id))!.last_used_at).toBe(qBefore); // and the server clock didn't move
  });

  it("signed-in (full) sessions do not slide", async () => {
    at(0);
    await S.setSession("user-1", "full");
    const before = jar.get("rp_session");
    at(20);
    sets = 0;
    expect(await S.slideSession(current()!)).toBeNull();
    expect(sets).toBe(0);
    expect(jar.get("rp_session")).toBe(before);
    at(31);
    expect(current()).toBeNull();
  });

  it("an older cookie with no creation time slides too, counted from the 30 days it was issued for", async () => {
    at(0);
    jar.set("rp_session", S.encodeSession({ uid: "", nonce: "nonce-slide", scope: "anon", exp: T0 + 30 * DAY }));
    at(29);
    expect(await loadPlanFor(current(), planId)).not.toBeNull();
    at(35);
    const s = current();
    expect(s).not.toBeNull();
    expect(s!.iat).toBe(T0); // kept, so the 90-day cap counts from the real start
  });
});

describe("the open route", () => {
  it("answers 204 for the owner's browser and 404 for another, and changes nothing for the other", async () => {
    const { POST } = await import("@/app/api/plans/[id]/open/route");
    const call = () => POST(new Request("http://test.local/x", { method: "POST", headers: { host: "test.local", origin: "http://test.local" } }), { params: Promise.resolve({ id: planId }) });
    at(0);
    await S.setSession("", "anon", "nonce-slide");
    at(20);
    expect((await call()).status).toBe(204);
    await S.setSession("", "anon", "someone-else");
    const before = jar.get("rp_session");
    at(25);
    expect((await call()).status).toBe(404);
    expect(jar.get("rp_session")).toBe(before);
  });
});
