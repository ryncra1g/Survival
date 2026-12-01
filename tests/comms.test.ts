import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PERSONAS } from "./fixtures/personas";
import { PATHWAY_BASE } from "./fixtures/pathwayVariants";
import { buildPlan } from "./helpers/build";
import { pageTexts, squash } from "./helpers/pdfText";
import type { Answers } from "@/lib/answers/schema";
import type { PlanDocument } from "@/lib/plan/document";
import { COMMS_FIELDS, COMMS_IDS, COMMS_KEY, applyComms, cleanComms, commsOf, mapsSearchUrl, withComms, withoutComms } from "@/lib/plan/comms";

/**
 * "Communications plan (fill in)": every blank is a text field the household fills in. Saved with the plan (encrypted, same column
 * as the inventory), through a route with the live plan's protections. Printed in the PDF and fridge sheet; never in an email or its
 * attachments, never sent to the AI model or Copy for AI, never in an event or a log line.
 */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.55" }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => {} }));

const ORIGIN = "http://test.local";
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rp-comms-"));
process.env.READYPLAN_DATA_DIR = DIR;
process.env.APP_URL = ORIGIN;

type Handler = Record<string, (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>>;
let comms: Handler, recompute: Handler, checks: Handler, pdfRoute: Handler, fridgeRoute: Handler;
let store: typeof import("@/lib/server/store/file").fileStore;
let session: typeof import("@/lib/server/session");
let planId: string;
const NONCE = "nonce-comms";
const SENT = (id: string) => `SENTINEL-${id}-Zq7`;

const as = (nonce: string | null) => {
  jar.clear();
  if (nonce) jar.set("rp_session", session.encodeSession({ uid: "", nonce, scope: "anon", exp: Date.now() + 3600_000 }));
};
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const put = (id: string, body: unknown, origin: string | null = ORIGIN) =>
  comms.PUT(new Request(`${ORIGIN}/x`, { method: "PUT", headers: { "content-type": "application/json", host: "test.local", ...(origin ? { origin } : {}) }, body: JSON.stringify(body) }), ctx(id));
const post = (id: string, body: unknown) =>
  recompute.POST(new Request(`${ORIGIN}/x`, { method: "POST", headers: { "content-type": "application/json", host: "test.local", origin: ORIGIN }, body: JSON.stringify(body) }), ctx(id));
const getPlan = async () => (await store.getPlan(planId))!;
const savedComms = async () => commsOf((await getPlan()).inventory as Record<string, unknown> | null);
const revNow = async () => (await getPlan()).version ?? 0;
const consentOf = async () => JSON.stringify((await getPlan()).consent);

async function makePlan(a: Answers, nonce: string) {
  const built = await buildPlan(a);
  const q = await store.createQuestionnaire({ user_id: null, session_nonce: nonce, answers: a, complete: true, version: 2 });
  const { TERMS_VERSION } = await import("@/lib/legal");
  return store.createPlan({
    questionnaire_id: q.id, user_id: null, computed_quantities: built.computed, plan: built.document, pdf_url: null, emailed_at: null, writer: "template",
    consent: { termsVersion: TERMS_VERSION, termsAcceptedAt: "2026-11-01T00:00:00.000Z", healthDataConsentAt: null },
  });
}

beforeAll(async () => {
  ({ fileStore: store } = await import("@/lib/server/store/file"));
  session = await import("@/lib/server/session");
  planId = (await makePlan({ ...PATHWAY_BASE, adults: 2, children: 1 } as Answers, NONCE)).id;
  comms = (await import("@/app/api/plans/[id]/comms/route")) as unknown as Handler;
  recompute = (await import("@/app/api/plans/[id]/recompute/route")) as unknown as Handler;
  checks = (await import("@/app/api/plans/[id]/checks/route")) as unknown as Handler;
  pdfRoute = (await import("@/app/api/plans/[id]/pdf/route")) as unknown as Handler;
  fridgeRoute = (await import("@/app/api/plans/[id]/checklist/route")) as unknown as Handler;
}, 120_000);

describe("the entries: plain text, cleaned, with limits", () => {
  it("strips control characters and angle brackets, collapses spaces and cuts to the field's limit", () => {
    expect(cleanComms("contact-name", "  Ana\u0000 <b>Ruiz</b>\n\n  ")).toBe("Ana b Ruiz /b");
    expect(cleanComms("contact-phone", "5".repeat(80)).length).toBe(30);
    expect(cleanComms("meet-near", "x".repeat(500)).length).toBe(120);
    expect(cleanComms("nope", "anything")).toBe("");
  });
  it("lives in the sealed column under a key no item can have, and the inventory never shows it", () => {
    const inv = { "co-alarm": { status: "have" as const } };
    const stored = withComms(inv, { "meet-near": "The library", "contact-name": "" });
    expect(commsOf(stored)).toEqual({ "meet-near": "The library" });
    expect(Object.keys(stored)).toContain(COMMS_KEY);
    expect(withoutComms(stored)).toEqual(inv);
    expect(COMMS_KEY).not.toMatch(/^[a-z0-9-]{1,40}$/);
    expect(withComms(stored, {})).toEqual(inv); // nothing typed removes the key
  });
  it("the Google Maps link has the right URL: the text is encoded", () => {
    expect(mapsSearchUrl("Town Library & Cafe, 12 Main St")).toBe("https://www.google.com/maps/search/?api=1&query=Town%20Library%20%26%20Cafe%2C%2012%20Main%20St");
  });
});

describe("PUT /api/plans/[id]/comms: the same protections as the live plan", () => {
  it("saves the fields that changed, with the plan; a field cleared is removed", async () => {
    as(NONCE);
    const rev = await revNow();
    const res = await put(planId, { rev, fields: { "contact-name": "  Ana <Ruiz> ", "meet-near": "Town Library" } });
    expect(res.status).toBe(200);
    expect(await savedComms()).toEqual({ "contact-name": "Ana Ruiz", "meet-near": "Town Library" });
    expect((await put(planId, { rev, fields: { "meet-near": "" } })).status).toBe(200);
    expect(await savedComms()).toEqual({ "contact-name": "Ana Ruiz" });
    // only the sealed column holds it: the plan document itself never has the words
    expect(JSON.stringify((await getPlan()).plan)).not.toContain("Ana Ruiz");
  });

  it("refuses no session, another browser, a wrong origin and bad input, and saves nothing", async () => {
    const before = JSON.stringify(await savedComms());
    const rev = await revNow();
    as(null);
    expect((await put(planId, { rev, fields: { school: "NO-SESSION" } })).status).toBe(404);
    as("some-other-browser");
    expect((await put(planId, { rev, fields: { school: "OTHER-BROWSER" } })).status).toBe(404);
    as(NONCE);
    expect((await put(planId, { rev, fields: { school: "WRONG-ORIGIN" } }, "https://evil.example")).status).toBe(403);
    expect((await put(planId, { rev, fields: { school: "NO-ORIGIN" } }, null)).status).toBe(403);
    expect((await put(planId, { rev, fields: { "not-a-field": "x" } })).status).toBe(400);
    expect((await put(planId, { rev, fields: {} })).status).toBe(400);
    expect((await put(planId, { rev, fields: { school: "y".repeat(401) } })).status).toBe(400);
    expect((await put("not-an-id", { rev, fields: { school: "x" } })).status).toBe(404);
    expect(JSON.stringify(await savedComms())).toBe(before);
  });

  it("a stale version is refused with the latest version and entries, and saves nothing (as the live plan does)", async () => {
    as(NONCE);
    const rev = await revNow();
    const res = await put(planId, { rev: rev + 3, fields: { school: "STALE" } });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "stale", rev, comms: { "contact-name": "Ana Ruiz" } });
    expect(await savedComms()).toEqual({ "contact-name": "Ana Ruiz" });
  });

  it("a save never changes the consent record, the plan, the checks or the version", async () => {
    as(NONCE);
    await checks.PUT(new Request(`${ORIGIN}/x`, { method: "PUT", headers: { "content-type": "application/json", host: "test.local", origin: ORIGIN }, body: JSON.stringify({ checks: { "stage-d3": true } }) }), ctx(planId));
    const before = { consent: await consentOf(), plan: JSON.stringify((await getPlan()).plan), checks: JSON.stringify((await getPlan()).checks), rev: await revNow(), computed: JSON.stringify((await getPlan()).computed_quantities) };
    for (const [i, id] of COMMS_IDS.entries()) expect((await put(planId, { rev: before.rev, fields: { [id]: `value ${i}` } })).status).toBe(200);
    expect({ consent: await consentOf(), plan: JSON.stringify((await getPlan()).plan), checks: JSON.stringify((await getPlan()).checks), rev: await revNow(), computed: JSON.stringify((await getPlan()).computed_quantities) }).toEqual(before);
    expect(JSON.parse(before.consent).termsVersion).toBeTruthy();
  });

  it("is rate limited per browser", async () => {
    const nonce = "nonce-limit";
    const id = (await makePlan({ ...PATHWAY_BASE } as Answers, nonce)).id;
    as(nonce);
    let last = 0;
    for (let i = 0; i < 301 && last !== 429; i++) last = (await put(id, { rev: 0, fields: { school: `n${i}` } })).status;
    expect(last).toBe(429);
  }, 120_000);
});

describe("the entries survive every rebuild", () => {
  it("owned items (recompute), a stage change and the Go further/spending controls keep them; a version conflict after a rebuild is refused", async () => {
    as(NONCE);
    const filled = await savedComms();
    expect(Object.keys(filled).length).toBe(COMMS_IDS.length);
    let rev = await revNow();
    const r1 = await post(planId, { rev, ownedItems: [] });
    expect(r1.status).toBe(200);
    expect(await savedComms()).toEqual(filled);
    rev = (await r1.json()).rev;
    const r2 = await post(planId, { rev, ownedItems: [], scenarioDays: 90, spending: "premium" });
    expect(r2.status).toBe(200);
    await checks.PUT(new Request(`${ORIGIN}/x`, { method: "PUT", headers: { "content-type": "application/json", host: "test.local", origin: ORIGIN }, body: JSON.stringify({ checks: { "stage-far": true } }) }), ctx(planId));
    expect(await savedComms()).toEqual(filled);
    // the old page (before the rebuilds) can't overwrite: a version conflict, like the live plan's
    expect((await put(planId, { rev, fields: { school: "FROM-AN-OLD-PAGE" } })).status).toBe(409);
    expect(await savedComms()).toEqual(filled);
  }, 120_000);

  it("a changed answer or a chosen level builds a new plan that keeps them", async () => {
    const { buildAndSavePlan } = await import("@/lib/server/plans");
    const old = await getPlan();
    const q = await store.createQuestionnaire({ user_id: null, session_nonce: NONCE, answers: { ...PATHWAY_BASE }, complete: true, version: 2 });
    const next = await buildAndSavePlan(null, q.id, { ...PATHWAY_BASE }, old.consent ?? null, undefined, commsOf(old.inventory as Record<string, unknown> | null));
    expect(commsOf(next.inventory as Record<string, unknown> | null)).toEqual(await savedComms());
    // a signed-in person's changed answer: the new plan takes the entries from their latest plan
    const user = await store.createUser({ email: "comms@example.com", consent_at: "2026-11-01T00:00:00.000Z", double_opt_in_at: "2026-11-01T00:00:00.000Z" } as never);
    const mine = await makePlan({ ...PATHWAY_BASE } as Answers, "nonce-user");
    await store.updatePlan(mine.id, { user_id: user.id, inventory: withComms(null, { "meet-far": "Aunt Rosa's house" }) as never });
    const q2 = await store.createQuestionnaire({ user_id: user.id, session_nonce: "nonce-user", answers: { ...PATHWAY_BASE }, complete: true, version: 2 });
    const rebuilt = await buildAndSavePlan(user.id, q2.id, { ...PATHWAY_BASE }, old.consent ?? null);
    expect(commsOf(rebuilt.inventory as Record<string, unknown> | null)).toEqual({ "meet-far": "Aunt Rosa's house" });
  }, 120_000);
});

describe("print: the PDF and the fridge sheet carry the entries; blanks stay blank", () => {
  it("the downloads print what was typed", async () => {
    as(NONCE);
    const typed = { "contact-name": "Ana Ruiz", "contact-phone": "555-0142", "meet-near": "Town Library", "meet-far": "Lincoln High School" };
    await store.updatePlan(planId, { inventory: withComms(null, typed) as never });
    const full = squash((await pageTexts(new Uint8Array(await (await pdfRoute.GET(new Request(`${ORIGIN}/api/plans/${planId}/pdf?full=1`), ctx(planId))).arrayBuffer()))).join(" "));
    for (const v of Object.values(typed)) expect(full).toContain(squash(v));
    const fridge = squash((await pageTexts(new Uint8Array(await (await fridgeRoute.GET(new Request(`${ORIGIN}/x`), ctx(planId))).arrayBuffer()))).join(" "));
    for (const v of ["Ana Ruiz", "555-0142", "Town Library", "Lincoln High School"]) expect(fridge).toContain(squash(v));
    await store.updatePlan(planId, { inventory: null });
    const blank = squash((await pageTexts(new Uint8Array(await (await fridgeRoute.GET(new Request(`${ORIGIN}/x`), ctx(planId))).arrayBuffer()))).join(" "));
    expect(blank).not.toContain("AnaRuiz");
  }, 120_000);

  it("applyComms fills only the rows with fields, and returns the same plan when nothing was typed", async () => {
    const { document: doc } = await buildPlan(PERSONAS[0].a);
    expect(applyComms(doc, {})).toBe(doc);
    const filled = applyComms(doc, { "meet-near": "Town Library" });
    const table = filled.sections.flatMap((s) => s.blocks).find((b) => b.type === "table" && b.caption === "Communications plan (fill in)");
    expect(JSON.stringify(table)).toContain("Town Library");
    expect(JSON.stringify(doc)).not.toContain("Town Library");
  });
});

describe("privacy: what the household types never leaves the plan", () => {
  it("for every persona, sentinel entries never appear in an email, its attachments, the AI input, Copy for AI, an event or a log line", async () => {
    const { renderPlanEmail } = await import("@/lib/email/render");
    const { writerPayload, allowedTokensFor } = await import("@/lib/llm/writer");
    const { buildDraft } = await import("@/lib/plan/build");
    const { computePlan } = await import("@/lib/rules/engine");
    const { SEED_CATALOG } = await import("@/lib/catalog/seed");
    const { aiSummary } = await import("@/lib/plan/aiSummary");
    const { emailPlan } = await import("@/lib/server/plans");
    const { TEST_CONSTANTS, TEST_NOW } = await import("./helpers/build");
    const logs: string[] = [];
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((k) => vi.spyOn(console, k).mockImplementation((...args: unknown[]) => void logs.push(args.map(String).join(" "))));
    const sentinels = Object.fromEntries(COMMS_IDS.map((id) => [id, SENT(id).slice(0, COMMS_FIELDS[id].kind === "phone" ? 28 : 100)]));
    const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "x", planUrl: "https://app.example/plan/x", pdfAttached: true };
    try {
      for (const p of PERSONAS) {
        const nonce = `nonce-priv-${p.name}`;
        const plan = await makePlan(p.a as Answers, nonce);
        as(nonce);
        expect((await put(plan.id, { rev: 0, fields: sentinels })).status, p.name).toBe(200);
        const all = Object.values(sentinels);
        const leaks = (text: string, where: string) => { for (const s of all) expect(text, `${p.name}: ${where}`).not.toContain(s); };
        const doc = plan.plan as PlanDocument;
        // the email, in both forms
        for (const stage of ["d3", "w2"] as const) {
          const e = renderPlanEmail(doc, { ...meta, stage });
          leaks(e.html, "email html");
          leaks(e.text, "email text");
        }
        // the whole email path, with its PDF and fridge attachments, to a confirmed address (demo mode writes the outbox)
        const user = await store.createUser({ email: `priv-${plan.id}@example.com`, consent_at: "2026-11-01T00:00:00.000Z", double_opt_in_at: "2026-11-01T00:00:00.000Z" } as never);
        await store.updatePlan(plan.id, { user_id: user.id });
        await emailPlan((await store.getPlan(plan.id))!, user);
        // the AI model's input and Copy for AI
        const cp = computePlan(p.a as Answers, TEST_CONSTANTS, SEED_CATALOG, TEST_NOW);
        const draft = buildDraft(cp, TEST_CONSTANTS);
        const allowed = Object.fromEntries(draft.sections.map((s) => [s.id, allowedTokensFor(s.summaryTemplate, draft.tokens)]));
        leaks(JSON.stringify(writerPayload(cp, draft, draft.sections.map((s) => s.id), allowed)), "AI input");
        leaks(aiSummary(doc, p.a as Answers), "Copy for AI");
        // the plan document, and the events
        leaks(JSON.stringify(doc), "plan document");
        leaks(JSON.stringify(await store.listEmailEvents(user.id)), "events");
      }
      // log lines from everything above (the route, the email path, the mailer)
      for (const s of Object.values(sentinels)) expect(logs.join("\n")).not.toContain(s);
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
    // the email attachments written to the demo outbox: text files directly, PDFs by their text
    const outbox = path.join(DIR, "outbox");
    const files = fs.existsSync(outbox) ? fs.readdirSync(outbox) : [];
    expect(files.length).toBeGreaterThan(PERSONAS.length);
    for (const f of files) {
      const buf = fs.readFileSync(path.join(outbox, f));
      const text = f.endsWith(".pdf") ? (await pageTexts(new Uint8Array(buf))).join(" ") : buf.toString("utf8");
      for (const s of Object.values(sentinels)) expect(squash(text), f).not.toContain(squash(s));
    }
    // at rest: the database file holds none of it in the clear
    const db = fs.readFileSync(path.join(DIR, "db.json"), "utf8");
    for (const s of Object.values(sentinels)) expect(db).not.toContain(s);
  }, 900_000);

  it("export includes the entries; deleting the plan removes them", async () => {
    const plan = await makePlan({ ...PATHWAY_BASE } as Answers, "nonce-export");
    await store.updatePlan(plan.id, { inventory: withComms(null, { school: "Maple Elementary" }) as never });
    expect(JSON.stringify(await store.getPlan(plan.id))).toContain("Maple Elementary"); // what the export returns for a plan row
    const q = (await store.getPlan(plan.id))!.questionnaire_id;
    await store.deleteStaleAnonQuestionnaires(-1);
    expect(await store.getPlan(plan.id)).toBeNull(); // the 30-day purge removes the plan, and the entries with it
    expect(await store.getQuestionnaire(q)).toBeNull();
  });

  it("the web plan page shows the fields only for a live plan, and the table is plain text for the email and the sample", async () => {
    const { PlanView } = await import("@/components/PlanView");
    const { document: doc } = await buildPlan(PERSONAS[0].a);
    const live = { rev: 0, ownedItems: [] as string[], haveAmounts: {} };
    const withFields = renderToStaticMarkup(createElement(PlanView, { doc, planId: "x", live, comms: { school: "Maple" } }));
    expect(withFields).toContain('data-comms="meet-near"');
    expect(withFields).toContain("Saved encrypted with your plan. Deleted after 30 days if you don&#x27;t confirm an email.");
    const sample = renderToStaticMarkup(createElement(PlanView, { doc, planId: "x" }));
    expect(sample).not.toContain("data-comms=");
  });
});
