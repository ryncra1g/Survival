import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { checkAppUrl } from "@/lib/releaseChecks";

/** The session cookie is Secure when APP_URL is https, not by NODE_ENV (a production build over http, e.g. a phone test, must keep its cookie). */
const set = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ set, get: () => undefined, delete: () => undefined }) }));

describe("session cookie Secure flag follows APP_URL", () => {
  beforeEach(() => set.mockClear());
  afterEach(() => vi.unstubAllEnvs());

  const flagFor = async (appUrl: string | undefined, nodeEnv = "production") => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("APP_URL", appUrl ?? "");
    const { setSession } = await import("@/lib/server/session");
    await setSession("", "anon");
    return set.mock.calls[0][2].secure as boolean;
  };

  it("is Secure when APP_URL is https, in production and in development", async () => {
    expect(await flagFor("https://app.example.com")).toBe(true);
    set.mockClear();
    expect(await flagFor("https://app.example.com", "development")).toBe(true);
  });

  it("is not Secure when APP_URL is http, even in a production build", async () => {
    expect(await flagFor("http://192.168.86.199:3300")).toBe(false);
    set.mockClear();
    expect(await flagFor("http://localhost:3000")).toBe(false);
    set.mockClear();
    expect(await flagFor(undefined)).toBe(false); // unset: the localhost default
  });

  it("keeps the other cookie options (httpOnly, lax, path)", async () => {
    await flagFor("https://app.example.com");
    expect(set.mock.calls[0][2]).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });
});

describe("release check: the production APP_URL must be https", () => {
  it("passes https and fails http, localhost, an empty value and a look-alike", () => {
    expect(checkAppUrl("https://app.example.com")).toBeNull();
    for (const bad of ["http://app.example.com", "http://localhost:3000", "", undefined, "app.example.com", "httpsx://x"]) expect(checkAppUrl(bad), String(bad)).toMatch(/APP_URL/);
  });

  it("the script exits 1 on http and 0 on https", () => {
    const run = (url: string) => {
      try {
        execFileSync("npx", ["tsx", "scripts/check-app-url.ts"], { env: { ...process.env, APP_URL: url }, stdio: "pipe", shell: true });
        return 0;
      } catch (e) {
        return (e as { status: number }).status;
      }
    };
    expect(run("http://192.168.86.199:3300")).toBe(1);
    expect(run("https://app.example.com")).toBe(0);
  }, 60_000);
});

describe("one https rule", () => {
  it("ignores case and surrounding spaces in both the cookie flag and the release check", async () => {
    const { secureCookies } = await import("@/lib/server/env");
    for (const u of ["HTTPS://x.com", " https://x.com\n"]) {
      expect(secureCookies(u), u).toBe(true);
      expect(checkAppUrl(u), u).toBeNull();
    }
  });
});
