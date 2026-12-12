import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildPlan } from "./helpers/build";
import { SEED_CATALOG } from "@/lib/catalog/seed";

/**
 * Production readiness (pre-launch): the daily cron route runs the reminder emails and the 30-day purge when (and only when) it has
 * CRON_SECRET, and `npm run seed` writes the gear stage tags. /release-check runs this file.
 */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rp-ready-"));
process.env.READYPLAN_DATA_DIR = dir;
process.env.CRON_SECRET = "cron-secret-value";
process.env.APP_URL = "http://test.local";
process.env.ACCOUNTS_ENABLED = "true"; // maintenance reminders belong to the accounts track
vi.mock("server-only", () => ({}));

const DAY = 86_400_000;
const TODAY = new Date("2026-12-15T12:00:00.000Z");
const ago = (days: number) => new Date(TODAY.getTime() - days * DAY).toISOString();
const dbFile = path.join(dir, "db.json");
const outbox = () => (fs.existsSync(path.join(dir, "outbox")) ? fs.readdirSync(path.join(dir, "outbox")) : []);

/** Move rows back in time (the file store stamps "now"): created_at / updated_at by id. */
function age(table: "users" | "plans" | "questionnaires", id: string, iso: string) {
  const db = JSON.parse(fs.readFileSync(dbFile, "utf8"));
  for (const r of db[table]) if (r.id === id) {
    const row = r as Record<string, string>;
    if (table === "questionnaires") row.updated_at = row.last_used_at = iso; // answers last changed and plan last used
    else row.created_at = iso;
  }
  fs.writeFileSync(dbFile, JSON.stringify(db));
}

describe("the cron route (reminder emails and the 30-day purge)", () => {
  let GET: (req: Request) => Promise<Response>;
  let store: typeof import("@/lib/server/store/file").fileStore;
  const ids: Record<string, string> = {};
  const run = (auth?: string) => GET(new Request("http://test.local/api/cron/emails", { headers: auth ? { authorization: auth } : {} }));

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: TODAY });
    ({ GET } = await import("@/app/api/cron/emails/route"));
    ({ fileStore: store } = await import("@/lib/server/store/file"));
    const { computed, document } = await buildPlan();
    const consent = null;
    const mkPlan = async (userId: string | null, createdDaysAgo: number, anonUpdatedDaysAgo?: number) => {
      const q = await store.createQuestionnaire({ user_id: userId, session_nonce: `n-${Math.random()}`, answers: {}, complete: true, version: 2 });
      const p = await store.createPlan({ questionnaire_id: q.id, user_id: userId, computed_quantities: computed as never, plan: document as never, pdf_url: null, emailed_at: null, writer: "template", consent });
      age("plans", p.id, ago(createdDaysAgo));
      if (anonUpdatedDaysAgo !== undefined) age("questionnaires", q.id, ago(anonUpdatedDaysAgo));
      return { q, p };
    };
    const mkUser = async (email: string, o: { confirmed?: boolean; followups?: boolean; unsub?: boolean; createdDaysAgo: number }) => {
      const u = await store.createUser({ email, consent_at: ago(o.createdDaysAgo), double_opt_in_at: o.confirmed ? ago(o.createdDaysAgo) : null, unsubscribed_at: o.unsub ? ago(1) : null, followups_opt_in: !!o.followups });
      age("users", u.id, ago(o.createdDaysAgo));
      return u;
    };
    // an unconfirmed person with a plan, 2 days ago: the one reminder to confirm
    ids.unconfirmed = (await mkUser("unconfirmed@example.com", { createdDaysAgo: 2 })).id;
    await mkPlan(ids.unconfirmed, 2);
    // a confirmed person who opted in to follow-ups, plan 2 days old: the day-1 follow-up
    ids.followup = (await mkUser("followup@example.com", { confirmed: true, followups: true, createdDaysAgo: 2 })).id;
    await mkPlan(ids.followup, 2);
    // opted out, unsubscribed: nothing
    ids.optedOut = (await mkUser("optedout@example.com", { confirmed: true, followups: false, createdDaysAgo: 2 })).id;
    await mkPlan(ids.optedOut, 2);
    ids.unsub = (await mkUser("unsub@example.com", { confirmed: true, followups: true, unsub: true, createdDaysAgo: 2 })).id;
    await mkPlan(ids.unsub, 2);
    // accounts track: a plan made exactly a month ago, reminders switched on: the monthly maintenance reminder
    ids.maint = (await mkUser("maint@example.com", { confirmed: true, followups: false, createdDaysAgo: 30 })).id;
    await mkPlan(ids.maint, 30 + 1); // 2026-11-14 .. day-of-month must match today's (15): use 30 days: 2026-11-15
    age("plans", (await store.listPlans(ids.maint))[0].id, "2026-11-15T12:00:00.000Z");
    await store.setReminderPrefs(ids.maint, { enabled: true, types: {} });
    // the 30-day purge: anonymous plans, one stale and one recent; an account's old plan stays
    ids.anonOld = (await mkPlan(null, 40, 40)).q.id;
    ids.anonNew = (await mkPlan(null, 3, 3)).q.id;
    ids.accountOld = (await mkPlan(ids.optedOut, 45, 45)).q.id;
    // an email that was never confirmed: kept 30 days after last use like a plan with no email, then deleted with the person's record
    ids.unconfOld = (await mkUser("neverconfirmed@example.com", { createdDaysAgo: 40 })).id;
    ids.unconfOldQ = (await mkPlan(ids.unconfOld, 40, 40)).q.id;
    ids.unconfOldPlan = (await store.listPlans(ids.unconfOld))[0].id;
    ids.unconfNew = (await mkUser("stillwaiting@example.com", { createdDaysAgo: 10 })).id;
    await mkPlan(ids.unconfNew, 10, 10);
    // email delivery records: one older than 12 months (kept by nobody), one recent
    await store.addEmailEvent({ user_id: ids.followup, type: "sent:ancient", provider_id: null, sent_at: ago(400) });
  });
  afterAll(() => vi.useRealTimers());

  it("needs CRON_SECRET: no header, a wrong secret and a missing configured secret all get 401 and do nothing", async () => {
    expect((await run()).status).toBe(401);
    expect((await run("Bearer wrong")).status).toBe(401);
    expect(outbox()).toHaveLength(0);
    expect(await store.getQuestionnaire(ids.anonOld)).not.toBeNull();
    const saved = process.env.CRON_SECRET;
    vi.resetModules();
    process.env.CRON_SECRET = "";
    const { GET: GET2 } = await import("@/app/api/cron/emails/route");
    expect((await GET2(new Request("http://test.local/x", { headers: { authorization: "Bearer " } }))).status).toBe(401);
    process.env.CRON_SECRET = saved;
    vi.resetModules();
    ({ GET } = await import("@/app/api/cron/emails/route"));
  });

  it("with the secret it sends the reminder emails, only to the people who should get them, and purges stale anonymous plans", async () => {
    const r = await run("Bearer cron-secret-value");
    expect(r.status).toBe(200);
    const body = (await r.json()) as { ok: boolean; sent: Record<string, number>; purgedAnonymous: number; purgedUnconfirmed: number; purgedEmailEvents: number };
    expect(body.ok).toBe(true);
    // reminder emails
    expect(body.sent.confirm_reminder, "confirm reminder").toBe(1);
    expect(body.sent.day1, "day-1 follow-up").toBe(1);
    expect(body.sent.reminder, "maintenance reminder (accounts track)").toBe(1);
    const files = outbox();
    expect(files.some((f) => f.includes("confirm_reminder"))).toBe(true);
    expect(files.some((f) => f.includes("followup_day1"))).toBe(true);
    expect(files.some((f) => f.includes("reminder_2026_12_15"))).toBe(true);
    expect(files).toHaveLength(3); // nobody who opted out or unsubscribed got anything
    // the 30-day purge
    expect(body.purgedAnonymous).toBe(1);
    expect(await store.getQuestionnaire(ids.anonOld)).toBeNull();
    expect(await store.getQuestionnaire(ids.anonNew)).not.toBeNull();
    expect(await store.getQuestionnaire(ids.accountOld)).not.toBeNull(); // an account's plans are never purged
    // an unconfirmed email: deleted 30 days after last use (the person's record, questionnaire and plan), kept before that
    expect(body.purgedUnconfirmed).toBe(1);
    expect(await store.getUser(ids.unconfOld)).toBeNull();
    expect(await store.getQuestionnaire(ids.unconfOldQ)).toBeNull();
    expect(await store.getPlan(ids.unconfOldPlan)).toBeNull();
    expect(await store.getUser(ids.unconfNew)).not.toBeNull();
    expect((await store.listPlans(ids.unconfNew)).length).toBe(1);
    // email delivery records older than 12 months are deleted
    expect(body.purgedEmailEvents).toBe(1);
    expect(await store.hasEmailEvent(ids.followup, "sent:ancient")).toBe(false);
    expect(await store.hasEmailEvent(ids.followup, "sent:followup_day1")).toBe(true);
  });

  it("is safe to run again the same day: no second email to anyone", async () => {
    const r = await run("Bearer cron-secret-value");
    const body = (await r.json()) as { sent: Record<string, number>; purgedAnonymous: number };
    expect(Object.values(body.sent).reduce((a, b) => a + b, 0)).toBe(0);
    expect(body.purgedAnonymous).toBe(0);
    expect(outbox()).toHaveLength(3);
  });
});

describe("npm run seed", () => {
  it("upserts every catalog item with its stage tag, and a tagged row reads back with the same stage", async () => {
    const upsert = vi.fn(async (_rows: unknown[]) => ({ error: null }));
    vi.resetModules();
    vi.doMock("@supabase/supabase-js", () => ({ createClient: () => ({ from: (table: string) => (table === "gear_catalog" ? { upsert } : {}) }) }));
    process.env.SUPABASE_URL = "http://supabase.test";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    await import("../scripts/seed");
    expect(upsert).toHaveBeenCalledTimes(1);
    const rows = upsert.mock.calls[0][0] as { id: string; tags: string[] }[];
    expect(rows).toHaveLength(SEED_CATALOG.length);
    const { catOut } = await import("@/lib/catalog/db");
    for (const item of SEED_CATALOG) {
      const row = rows.find((r) => r.id === item.id)!;
      expect(row.tags.filter((t) => t.startsWith("stage:")), item.id).toEqual([`stage:${item.stage}`]);
      expect(catOut(row as never).stage, item.id).toBe(item.stage);
    }
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    vi.doUnmock("@supabase/supabase-js");
  });
});
