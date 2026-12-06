import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isAmazon } from "@/lib/affiliate";
import { itemLinksToCheck, reviewReport, reviewState, REVIEW_DUE_DAYS } from "@/lib/catalog/health";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";

const HIDE = DEFAULT_CONSTANTS.catalog.staleAfterDays;
const day = (n: number) => new Date(Date.parse("2026-12-06") - n * 86_400_000).toISOString().slice(0, 10);

describe("catalog review window (audit AFF-3)", () => {
  it("flags over 90 days as due, over the engine's hide limit as hidden, and leaves the hide limit unchanged", () => {
    expect(HIDE).toBe(183);
    expect(REVIEW_DUE_DAYS).toBe(90);
    expect(reviewState({ reviewedAt: day(90) }, "2026-12-06", HIDE)).toBe("ok");
    expect(reviewState({ reviewedAt: day(91) }, "2026-12-06", HIDE)).toBe("due");
    expect(reviewState({ reviewedAt: day(183) }, "2026-12-06", HIDE)).toBe("due");
    expect(reviewState({ reviewedAt: day(184) }, "2026-12-06", HIDE)).toBe("hidden");
    expect(reviewState({ reviewedAt: "not a date" }, "2026-12-06", HIDE)).toBe("hidden");
  });
  it("reports due and hidden active items only", () => {
    const items = [{ ...SEED_CATALOG[0], id: "a", reviewedAt: day(10) }, { ...SEED_CATALOG[0], id: "b", reviewedAt: day(100) }, { ...SEED_CATALOG[0], id: "c", reviewedAt: day(300) }, { ...SEED_CATALOG[0], id: "d", reviewedAt: day(300), active: false }];
    expect(reviewReport(items as never, "2026-12-06", HIDE)).toEqual({ checked: 3, due: ["b"], hidden: ["c"] });
  });
  it("only non-Amazon affiliate URLs of active items are fetched (Amazon search links never are)", () => {
    const base = { ...SEED_CATALOG[0] };
    const out = itemLinksToCheck([{ ...base, id: "x", affiliateUrl: "https://shop.example/x" }, { ...base, id: "y", affiliateUrl: "https://www.amazon.com/dp/B0ABCDEFGH" }, { ...base, id: "z", affiliateUrl: "https://shop.example/z", active: false }, { ...base, id: "w", affiliateUrl: null }] as never, isAmazon);
    expect(out).toEqual([{ id: "x", url: "https://shop.example/x" }]);
  });
});

describe("health endpoint and cron heartbeat (audit ENG-8)", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); delete process.env.CRON_HEARTBEAT_URL; });
  it("/api/health answers 200 with no data and no caching", async () => {
    const { GET } = await import("@/app/api/health/route");
    const r = GET();
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
  const run = async (hb: string | undefined, fetchImpl: () => Promise<unknown>) => {
    process.env.READYPLAN_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-hb-"));
    process.env.CRON_SECRET = "hb-secret";
    if (hb) process.env.CRON_HEARTBEAT_URL = hb;
    const spy = vi.fn((..._a: unknown[]) => fetchImpl());
    vi.stubGlobal("fetch", spy);
    const { GET } = await import("@/app/api/cron/emails/route");
    const res = await GET(new Request("http://t/api/cron/emails", { headers: { authorization: "Bearer hb-secret" } }));
    return { res, spy };
  };
  it("pings the heartbeat address once when set, with a bare GET", async () => {
    const { res, spy } = await run("https://hc.example/ping/abc", async () => new Response("ok"));
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toBe("https://hc.example/ping/abc");
    expect((spy.mock.calls[0][1] as RequestInit).method).toBe("GET");
    expect((spy.mock.calls[0][1] as RequestInit).body).toBeUndefined();
  });
  it("does nothing when unset or not https, and a failing monitor never fails the cron", async () => {
    expect((await run(undefined, async () => new Response("ok"))).spy).not.toHaveBeenCalled();
    expect((await run("http://hc.example/x", async () => new Response("ok"))).spy).not.toHaveBeenCalled();
    const { res } = await run("https://hc.example/ping/abc", async () => { throw new Error("down"); });
    expect(res.status).toBe(200);
  });
});
