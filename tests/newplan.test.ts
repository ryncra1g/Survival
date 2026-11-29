import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { AnswersSchema, DEFAULT_ANSWERS, NEW_ANSWERS, spendingOf } from "@/lib/answers/schema";
import { buildPlan } from "./helpers/build";
import { PERSONAS } from "./fixtures/personas";

/** New plans start at the Essential spending level (approved); saved answers keep the level their budget maps to. */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined), set: (n: string, v: string) => void jar.set(n, v), delete: (n: string) => void jar.delete(n) }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.50" }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => {} }));
process.env.READYPLAN_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-new-"));
process.env.APP_URL = "http://test.local";

describe("a fresh questionnaire starts at Essential", () => {
  it("'Build my free plan' creates a questionnaire whose answers say Essential", async () => {
    const { POST } = await import("@/app/api/start/route");
    const { fileStore } = await import("@/lib/server/store/file");
    const res = await POST(new Request("http://test.local/api/start", { method: "POST", headers: { host: "test.local", origin: "http://test.local" } }));
    expect(res.status).toBe(303);
    const id = res.headers.get("location")!.split("/q/")[1];
    const q = (await fileStore.getQuestionnaire(id))!;
    expect(q.answers).toMatchObject({ spending: "essential" });
    expect(spendingOf(AnswersSchema.parse({ ...(q.answers as object), zip: "11746" }))).toBe("essential");
  });

  it("its plan uses Essential for every slot, names the level, and the dashboard shows Essential selected", async () => {
    for (const base of [NEW_ANSWERS, ...PERSONAS.map((p) => ({ ...p.a, spending: "essential" as const }))]) {
      const r = await buildPlan({ ...base, zip: base.zip === "" ? "11746" : base.zip });
      const slots = r.computed.budget.slots.filter((s) => s.group !== "food" && s.chosen && !s.byChoice);
      expect(slots.length).toBeGreaterThan(0);
      for (const s of slots) expect(s.chosenLevel, s.group).toBe("essential");
      expect(r.document.overview!.budget!.label).toBe("Essential");
    }
    const r = await buildPlan({ ...NEW_ANSWERS, zip: "11746" });
    const { ChecksProvider } = await import("@/components/ChecksContext");
    const { PlanOverview } = await import("@/components/Dashboard");
    const html = renderToString(
      createElement(ChecksProvider, { planId: "p", initial: {}, children: createElement(PlanOverview, { overview: r.document.overview, buyHref: {}, planId: "p", live: { rev: 0, ownedItems: [], spending: spendingOf(r.computed.answers), scenarioDays: 14 } }) }),
    );
    expect(html).toMatch(/aria-pressed="true"[^>]*>Essential</);
    expect(html).not.toMatch(/aria-pressed="true"[^>]*>(Standard|Premium)</);
  });

  it("answers saved before the Spending level keep the level their budget maps to", () => {
    for (const [budget, level] of [["under_500", "essential"], ["500_1500", "standard"], ["1500_5000", "standard"], ["5000_plus", "premium"]] as const)
      expect(spendingOf(AnswersSchema.parse({ ...DEFAULT_ANSWERS, zip: "11746", budget }))).toBe(level);
    expect(DEFAULT_ANSWERS).not.toHaveProperty("spending");
  });
});
