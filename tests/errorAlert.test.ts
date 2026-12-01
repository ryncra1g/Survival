import { describe, expect, it, vi } from "vitest";
import { alertOwner, buildAlert, makeLimiter, maskPath, scrub } from "@/lib/server/errorAlert";

/** Error alerts: an unhandled server error in production is emailed to the owner with no personal data, rate-limited, off without the env value. */
const PLAN = "3f2b1c4d-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-01T15:00:00Z");
const req = { path: `/plan/${PLAN}/pdf?token=abc&email=a@b.com`, method: "GET" };

describe("no personal data", () => {
  it("masks ids, drops the query, and scrubs emails, ids, long tokens and digit runs from the message", () => {
    expect(maskPath(req.path)).toBe("/plan/[id]/pdf");
    const msg = scrub(`Failed for jane.doe@example.com plan ${PLAN} zip 10025 token abcdefghijklmnopqrstuvwxyz123456 phone 5551234567`);
    for (const secret of ["jane.doe", "example.com", PLAN, "10025", "abcdefghijklmnop", "5551234567"]) expect(msg, secret).not.toContain(secret);
    expect(msg).toContain("[email]");
  });

  it("drops quoted text and JSON fragments, masks ids in the path, and keeps the digest", () => {
    expect(scrub('Unexpected token in {"zip":"10025","name":"Jane"} near "Jane Roe"')).not.toMatch(/10025|Jane/);
    expect(maskPath("/api/plans/abc123def456/checks")).toBe("/api/plans/[id]/checks");
    expect(maskPath("/go/co-alarm")).toBe("/go/co-alarm");
    const a = buildAlert(Object.assign(new Error("x"), { digest: "2345678901" }), req, {}, NOW);
    expect(a.text).toContain("Digest: 2345678901");
  });

  it("the alert has the route, time and error, and nothing from the request", () => {
    const a = buildAlert(new Error(`bad plan ${PLAN} for a@b.com`), req, { routePath: "/plan/[id]/pdf", routeType: "route" }, NOW);
    expect(a.text).toContain("Route: GET /plan/[id]/pdf");
    expect(a.text).toContain("Time: 2026-12-01T15:00:00.000Z");
    expect(a.text).toContain("Error: Error: bad plan [id] for [email]");
    for (const s of [PLAN, "a@b.com", "token=abc", "email="]) expect(a.text + a.subject, s).not.toContain(s);
  });
});

describe("rate limit", () => {
  it("the same error is sent once per 30 minutes, and at most 6 an hour; the next alert says how many were held back", () => {
    const l = makeLimiter();
    const t0 = NOW.getTime();
    expect(l.allow("a", t0)).toBe(0);
    l.record("a", t0);
    expect(l.allow("a", t0 + 1000)).toBeNull(); // same error
    expect(l.allow("a", t0 + 2000)).toBeNull();
    for (let i = 0; i < 5; i++) {
      expect(l.allow(`e${i}`, t0 + 3000 + i)).not.toBeNull();
      l.record(`e${i}`, t0 + 3000 + i); // 6 in the hour so far
    }
    expect(l.allow("another", t0 + 4000)).toBeNull(); // hourly cap
    expect(l.allow("a", t0 + 31 * 60_000)).toBeNull(); // the same error is allowed again, but the hourly cap still holds
    expect(l.allow("a", t0 + 61 * 60_000)).not.toBeNull(); // an hour later: allowed again
  });
});

describe("alertOwner", () => {
  const err = new Error("boom");
  it("is off without the env value, and outside production", async () => {
    const send = vi.fn(async (_to: string, _subject: string, _text: string) => true);
    expect(await alertOwner(err, req, {}, { send, prod: true, to: "", limiter: makeLimiter() })).toBe(false);
    expect(await alertOwner(err, req, {}, { send, prod: false, to: "owner@example.com", limiter: makeLimiter() })).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends one email to the owner in production, then holds repeats back", async () => {
    const send = vi.fn(async (_to: string, _subject: string, _text: string) => true);
    const limiter = makeLimiter();
    const deps = { send, prod: true, to: "owner@example.com", now: NOW, limiter };
    expect(await alertOwner(err, req, { routeType: "route" }, deps)).toBe(true);
    expect(await alertOwner(err, req, { routeType: "route" }, deps)).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBe("owner@example.com");
    expect(send.mock.calls[0][2]).not.toContain(PLAN);
  });

  it("never throws, even when sending fails", async () => {
    const send = vi.fn(async () => { throw new Error("mail down"); });
    expect(await alertOwner(err, req, {}, { send, prod: true, to: "owner@example.com", limiter: makeLimiter() })).toBe(false);
  });

  it("a failed send does not use up the limit: the next try goes out", async () => {
    const limiter = makeLimiter();
    const deps = { prod: true, to: "owner@example.com", now: NOW, limiter };
    expect(await alertOwner(err, req, {}, { ...deps, send: async () => false })).toBe(false);
    expect(await alertOwner(err, req, {}, { ...deps, send: async () => true })).toBe(true);
  });
});

describe("instrumentation onRequestError", () => {
  it("passes the route and error to the alert (node runtime only)", async () => {
    const alertOwnerMock = vi.fn(async () => true);
    vi.resetModules();
    vi.doMock("@/lib/server/errorAlert", () => ({ alertOwner: alertOwnerMock }));
    const { onRequestError } = await import("../instrumentation");
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await onRequestError(new Error("x"), { path: "/p", method: "GET" }, {});
    expect(alertOwnerMock).not.toHaveBeenCalled();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await onRequestError(new Error("x"), { path: "/p", method: "POST" }, { routeType: "route" });
    expect(alertOwnerMock).toHaveBeenCalledWith(expect.any(Error), { path: "/p", method: "POST" }, { routeType: "route" });
    vi.unstubAllEnvs();
    vi.doUnmock("@/lib/server/errorAlert");
  });
});
