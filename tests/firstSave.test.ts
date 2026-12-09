import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SAMPLE_HOUSEHOLD } from "./fixtures/households";

/**
 * The first live save on a freshly generated plan. A plan made by the real generate route starts at version 0 and the page is
 * given that version; the first change must save (version 1), and only a copy that is really behind gets 409.
 */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.21" }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => {} }));

const ORIGIN = "http://test.local";
process.env.READYPLAN_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-first-"));
process.env.APP_URL = ORIGIN;

type Handler = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
let store: typeof import("@/lib/server/store/file").fileStore;
let revOf: typeof import("@/lib/plan/rev").revOf;
let planId: string;

const call = (h: Handler, id: string, body: unknown) =>
  h(new Request(`${ORIGIN}/x`, { method: "POST", headers: { "content-type": "application/json", host: "test.local", origin: ORIGIN }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  ({ fileStore: store } = await import("@/lib/server/store/file"));
  ({ revOf } = await import("@/lib/plan/rev"));
  const { encodeSession } = await import("@/lib/server/session");
  jar.set("rp_session", encodeSession({ uid: "", nonce: "nonce-first", scope: "anon", exp: Date.now() + 3600_000 }));
  const q = await store.createQuestionnaire({ user_id: null, session_nonce: "nonce-first", answers: {}, complete: false, version: 2 });
  const generate = (await import("@/app/api/questionnaire/[id]/generate/route")) as unknown as Record<string, Handler>;
  const r = await generate.POST(new Request(`${ORIGIN}/x`, { method: "POST", headers: { "content-type": "application/json", host: "test.local", origin: ORIGIN }, body: JSON.stringify({ answers: SAMPLE_HOUSEHOLD, consent: { terms: true, health: true } }) }), { params: Promise.resolve({ id: q.id }) });
  expect(r.status).toBe(200);
  planId = (await r.json()).planId;
}, 120_000);

describe("the first live save on a freshly generated plan", () => {
  it("starts at the version the page is given, and the first save succeeds", async () => {
    const { POST } = (await import("@/app/api/plans/[id]/recompute/route")) as unknown as Record<string, Handler>;
    const plan = (await store.getPlan(planId))!;
    expect(revOf(plan)).toBe(0); // what app/plan/[id]/page.tsx passes to the page
    const r = await call(POST, planId, { rev: revOf(plan), ownedItems: [], waterFilter: "household" });
    expect(r.status).toBe(200);
    expect((await r.json()).rev).toBe(1);
    expect(revOf((await store.getPlan(planId))!)).toBe(1);
  }, 60_000);

  it("a copy that is really behind still gets 409 with the latest version", async () => {
    const { POST } = (await import("@/app/api/plans/[id]/recompute/route")) as unknown as Record<string, Handler>;
    const r = await call(POST, planId, { rev: 0, ownedItems: [], waterFilter: "none" }); // the page still thinks version 0
    expect(r.status).toBe(409);
    const body = await r.json();
    expect(body.error).toBe("stale");
    expect(body.rev).toBe(1);
    expect(revOf((await store.getPlan(planId))!)).toBe(1); // nothing was saved
  }, 60_000);
});
