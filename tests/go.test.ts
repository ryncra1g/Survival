import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SEED_CATALOG } from "@/lib/catalog/seed";

/** /go/<itemId>: still redirects to the store, counts a click at most once per few seconds per item and 60 an hour per address, and sends no referrer. */
let ip = "203.0.113.1";
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
  headers: async () => new Headers({ "x-forwarded-for": ip }),
}));
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-go-"));
process.env.READYPLAN_DATA_DIR = DIR;
process.env.APP_URL = "http://test.local";

let go: (req: Request, ctx: { params: Promise<{ itemId: string }> }) => Promise<Response>;
let store: typeof import("@/lib/server/store/file").fileStore;
const hit = (id: string, q = "") => go(new Request(`http://test.local/go/${id}${q}`), { params: Promise.resolve({ itemId: id }) });
const clicks = async () => (await store.stats()).affiliateClicks;

beforeAll(async () => {
  go = (await import("@/app/go/[itemId]/route")).GET;
  store = (await import("@/lib/server/store/file")).fileStore;
});

describe("/go hardening", () => {
  it("redirects with no referrer, noindex and the source", async () => {
    ip = "203.0.113.2";
    const r = await hit("co-alarm");
    expect([302, 307]).toContain(r.status);
    expect(r.headers.get("location")).toMatch(/^https:\/\/www\.amazon\.com\/s\?k=/);
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
    expect(r.headers.get("x-robots-tag")).toBe("noindex");
  });
  it("counts a repeat of the same item from one address once, but still redirects", async () => {
    ip = "203.0.113.3";
    const before = await clicks();
    const a = await hit("radio"), b = await hit("radio"), c = await hit("radio");
    expect([a, b, c].every((r) => /amazon\.com/.test(r.headers.get("location") ?? ""))).toBe(true);
    expect((await clicks()) - before).toBe(1);
  });
  it("counts at most 60 clicks an hour per address; every visitor still reaches the store", async () => {
    ip = "203.0.113.4";
    const before = await clicks();
    const ids = SEED_CATALOG.filter((i) => i.models.some((m) => !/already own|use old|match current|rotate favorites|local/i.test(m))).slice(0, 66).map((i) => i.id);
    expect(ids.length).toBe(66);
    for (const id of ids) expect((await hit(id)).headers.get("location"), id).toMatch(/^https:/);
    expect((await clicks()) - before).toBe(60);
  });
  it("another address is counted separately", async () => {
    ip = "203.0.113.5";
    const before = await clicks();
    await hit("headlamps");
    expect((await clicks()) - before).toBe(1);
  });
  it("Buy links in the web plan say noreferrer", () => {
    for (const f of ["components/Dashboard.tsx", "components/PlanView.tsx", "components/StepExtras.tsx"]) {
      const src = fs.readFileSync(f, "utf8");
      expect(src, f).toContain("noopener noreferrer");
      expect(src, f).not.toMatch(/rel="sponsored nofollow noopener"/);
    }
  });
});
