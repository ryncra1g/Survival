import { describe, expect, it, vi } from "vitest";
import nextConfig, { CSP_REPORT_ONLY } from "../next.config";
import { POST } from "@/app/api/csp-report/route";

describe("Content-Security-Policy (report-only)", () => {
  it("is sent on every page as report-only, never enforced yet", async () => {
    const rules = await nextConfig.headers!();
    const keys = rules.flatMap((r) => r.headers.map((h) => h.key));
    expect(keys).toContain("Content-Security-Policy-Report-Only");
    expect(keys).not.toContain("Content-Security-Policy");
  });
  it("allows Turnstile and nothing else outside, forbids plugins and framing", () => {
    expect(CSP_REPORT_ONLY).toContain("script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com");
    expect(CSP_REPORT_ONLY).toContain("frame-src https://challenges.cloudflare.com");
    expect(CSP_REPORT_ONLY).toContain("object-src 'none'");
    expect(CSP_REPORT_ONLY).toContain("frame-ancestors 'none'");
    const outside = CSP_REPORT_ONLY.match(/https:\/\/[a-z.]+/g) ?? [];
    expect([...new Set(outside)]).toEqual(["https://challenges.cloudflare.com"]);
  });
  it("the report route answers 204 and logs the directive and origin only (no path, query or page address)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const body = JSON.stringify({ "csp-report": { "effective-directive": "script-src", "blocked-uri": "https://evil.example/a/b?secret=SENTINEL-Q", "document-uri": "https://app.example/plan/SENTINEL-PLAN" } });
    const res = await POST(new Request("http://t/api/csp-report", { method: "POST", body }));
    expect(res.status).toBe(204);
    const out = warn.mock.calls.flat().join(" ");
    expect(out).toContain("script-src blocked https://evil.example");
    expect(out).not.toMatch(/SENTINEL|secret|\/a\/b/);
    expect((await POST(new Request("http://t/x", { method: "POST", body: "not json" }))).status).toBe(204);
    warn.mockRestore();
  });
});
