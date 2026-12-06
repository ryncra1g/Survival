import { describe, expect, it } from "vitest";
import fs from "node:fs";

/** docs/DEPLOY.md must stay true: every migration in order, every variable in .env.example, the cron path in vercel.json, the webhook route. */
const doc = fs.readFileSync("docs/DEPLOY.md", "utf8");

describe("docs/DEPLOY.md", () => {
  it("lists every migration file, in order, and nothing else", () => {
    const files = fs.readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort().map((f) => f.replace(/\.sql$/, ""));
    const line = doc.split("\n").find((l) => l.includes(`\`${files[0]}\``))!;
    expect(line).toBeTruthy();
    const listed = [...line.matchAll(/`(\d{4}_[a-z_]+)`/g)].map((m) => m[1]);
    expect(listed).toEqual(files);
  });
  it("mentions every variable in .env.example", () => {
    const vars = fs.readFileSync(".env.example", "utf8").split(/\r?\n/).map((l) => /^([A-Z][A-Z0-9_]+)=/.exec(l)?.[1]).filter(Boolean) as string[];
    expect(vars.length).toBeGreaterThan(15);
    for (const v of vars) expect(doc, v).toContain(v);
  });
  it("names the cron path and the Resend webhook route that exist", () => {
    const cron = JSON.parse(fs.readFileSync("vercel.json", "utf8")).crons[0].path as string;
    expect(doc).toContain(cron);
    expect(fs.existsSync("app/api/webhooks/resend/route.ts")).toBe(true);
    expect(doc).toContain("/api/webhooks/resend");
    expect(fs.existsSync("scripts/check-app-url.ts")).toBe(true);
    expect(doc).toContain("scripts/check-app-url.ts");
  });
  it("keeps both feature flags off", () => {
    expect(doc).toMatch(/`ACCOUNTS_ENABLED`[^\n]*`false`|ACCOUNTS_ENABLED[^\n]*leave `false`/);
  });
});
