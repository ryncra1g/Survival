import type { PlanConsent } from "@/lib/legal";
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import type { CatalogItem } from "@/lib/catalog/types";
import { newId, seal, unseal, type Sealed } from "../crypto";
import { canonicalCatalogOrder } from "@/lib/catalog/order";
import type { EmailEventRow, PlanRow, QuestionnaireRow, RuleConstantsRow, Stats, Store, TokenRow, UserRow } from "./types";
import { AI_COPY_EVENT } from "./types";
import { lastUseMs } from "./lastUse";
import { DEFAULT_REMINDER_PREFS, type Inventory, type Place, type ReminderPrefs } from "@/lib/accountData";

/**
 * Demo/dev store: a JSON file at .data/db.json. Same encryption as production
 * (answers and plans are sealed). Not for production — single process, no locking.
 */
type StoredQ = Omit<QuestionnaireRow, "answers"> & { answers_json: Sealed };
type StoredP = Omit<PlanRow, "computed_quantities" | "plan" | "consent" | "inventory"> & { computed_quantities_json: Sealed; plan_json: Sealed; consent_json?: Sealed | null; inventory_json?: Sealed | null };
/** Same columns as migrations 0007 (places_json, encrypted) and 0008 (reminder_prefs). */
type StoredU = UserRow & { places_json?: Sealed | null; reminder_prefs?: ReminderPrefs | null };
interface DB {
  users: StoredU[];
  questionnaires: StoredQ[];
  plans: StoredP[];
  tokens: TokenRow[];
  gear_catalog: CatalogItem[];
  rule_constants: RuleConstantsRow[];
  email_events: EmailEventRow[];
  rate_limits: Record<string, { count: number; reset: number }>;
}

const FILE = path.join(process.env.READYPLAN_DATA_DIR || path.join(process.cwd(), ".data"), "db.json");
const now = () => new Date().toISOString();
/** A plan in use is recorded at most this often (see Store.touchQuestionnaire). */
export const TOUCH_MIN_MS = 3_600_000;

export function clickStats(events: { type: string; provider_id: string | null }[]) {
  const counts = new Map<string, number>();
  for (const e of events) if (e.type === "affiliate_click" && e.provider_id) counts.set(e.provider_id, (counts.get(e.provider_id) ?? 0) + 1);
  return clickCounts([...counts.entries()].map(([itemId, clicks]) => ({ itemId, clicks })));
}
/** Totals and the top 8 items, most clicks first, ties by item id (the same order in every store). */
export function clickCounts(rows: { itemId: string; clicks: number }[]) {
  return {
    affiliateClicks: rows.reduce((t, r) => t + r.clicks, 0),
    topClicks: [...rows].sort((a, b) => b.clicks - a.clicks || (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0)).slice(0, 8),
  };
}

function load(): DB {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8")) as DB;
  } catch {
    // A copy: writes must never change the shared SEED_CATALOG in memory (code review).
    return { users: [], questionnaires: [], plans: [], tokens: [], gear_catalog: structuredClone(SEED_CATALOG), rule_constants: [], email_events: [], rate_limits: {} };
  }
}
function save(db: DB) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(FILE + ".tmp", FILE);
}
function tx<T>(fn: (db: DB) => T): T {
  const db = load();
  const out = fn(db);
  save(db);
  return out;
}

const qOut = (q: StoredQ): QuestionnaireRow => {
  const { answers_json, ...rest } = q;
  return { ...rest, last_used_at: q.last_used_at ?? q.updated_at, answers: unseal(answers_json) }; // an older row has no last_used_at
};
const pOut = (p: StoredP): PlanRow => {
  const { computed_quantities_json, plan_json, consent_json, inventory_json, ...rest } = p;
  return {
    ...rest,
    checks: rest.checks ?? {},
    computed_quantities: unseal(computed_quantities_json),
    plan: unseal(plan_json),
    consent: consent_json ? unseal<PlanConsent>(consent_json) : null,
    inventory: inventory_json ? unseal<Inventory>(inventory_json) : null,
  };
};
/** Users leave the store without their sealed columns (places and prefs have their own methods). */
const uOut = (u: StoredU | undefined): UserRow | null => {
  if (!u) return null;
  const { places_json: _p, reminder_prefs: _r, ...rest } = u;
  return rest;
};

export const fileStore: Store = {
  async getUserByEmail(email) {
    return uOut(load().users.find((u) => u.email === email.toLowerCase()));
  },
  async getUser(id) {
    return uOut(load().users.find((u) => u.id === id));
  },
  async createUser(u) {
    return tx((db) => {
      const row: UserRow = { ...u, email: u.email.toLowerCase(), id: newId(), created_at: now() };
      db.users.push(row);
      return row;
    });
  },
  async updateUser(id, patch) {
    tx((db) => {
      const u = db.users.find((x) => x.id === id);
      if (u) Object.assign(u, patch);
    });
  },
  async listUsers() {
    return load().users.map((u) => uOut(u)!);
  },
  async deleteUserCascade(id) {
    tx((db) => {
      const qids = new Set(db.questionnaires.filter((q) => q.user_id === id).map((q) => q.id));
      db.users = db.users.filter((u) => u.id !== id);
      db.questionnaires = db.questionnaires.filter((q) => q.user_id !== id);
      db.plans = db.plans.filter((p) => p.user_id !== id && !qids.has(p.questionnaire_id));
      db.tokens = db.tokens.filter((t) => t.user_id !== id);
      db.email_events = db.email_events.filter((e) => e.user_id !== id);
    });
  },
  async createQuestionnaire(q) {
    return tx((db) => {
      const { answers, ...rest } = q;
      const row: StoredQ = { ...rest, answers_json: seal(answers), id: newId(), created_at: now(), updated_at: now(), last_used_at: now() };
      db.questionnaires.push(row);
      return qOut(row);
    });
  },
  async getQuestionnaire(id) {
    const q = load().questionnaires.find((x) => x.id === id);
    return q ? qOut(q) : null;
  },
  async updateQuestionnaire(id, patch) {
    tx((db) => {
      const q = db.questionnaires.find((x) => x.id === id);
      if (!q) return;
      if (patch.answers) q.answers_json = seal(patch.answers);
      if (patch.complete !== undefined) q.complete = patch.complete;
      if (patch.user_id !== undefined) q.user_id = patch.user_id;
      q.updated_at = now();
    });
  },
  async touchQuestionnaire(id) {
    const q = load().questionnaires.find((x) => x.id === id);
    if (!q || Date.now() - Date.parse(q.last_used_at ?? q.updated_at) < TOUCH_MIN_MS) return;
    tx((db) => {
      const row = db.questionnaires.find((x) => x.id === id);
      if (row) row.last_used_at = now();
    });
  },
  async deleteStaleAnonQuestionnaires(days) {
    return tx((db) => {
      const cutoff = Date.now() - days * 86_400_000;
      const before = db.questionnaires.length;
      // Strictly older than the cutoff on both dates (the later of updated_at and last_used_at), like the Supabase store's two .lt() filters.
      const gone = new Set(db.questionnaires.filter((q) => !q.user_id && lastUseMs(q) < cutoff).map((q) => q.id));
      db.questionnaires = db.questionnaires.filter((q) => !gone.has(q.id));
      db.plans = db.plans.filter((p) => !gone.has(p.questionnaire_id));
      return before - db.questionnaires.length;
    });
  },
  async listQuestionnaires(userId) {
    return load().questionnaires.filter((q) => q.user_id === userId).map(qOut);
  },
  async createPlan(p) {
    return tx((db) => {
      // inventory is sealed like in Supabase (it was stored unencrypted under "inventory" and then read back as null).
      const { computed_quantities, plan, consent, inventory, ...rest } = p;
      const row: StoredP = { ...rest, computed_quantities_json: seal(computed_quantities), plan_json: seal(plan), consent_json: consent ? seal(consent) : null, inventory_json: inventory ? seal(inventory) : null, id: newId(), created_at: now(), version: 0 };
      db.plans.push(row);
      return pOut(row);
    });
  },
  async getPlan(id) {
    const p = load().plans.find((x) => x.id === id);
    return p ? pOut(p) : null;
  },
  async replacePlan(id, next, expectedVersion) {
    // One transaction on the file: the check and the write can't be split by another request.
    return tx((db) => {
      const p = db.plans.find((x) => x.id === id);
      if (!p) return false;
      if (expectedVersion !== undefined && (p.version ?? 0) !== expectedVersion) return false;
      p.computed_quantities_json = seal(next.computed_quantities);
      p.plan_json = seal(next.plan);
      p.writer = next.writer;
      p.version = (p.version ?? 0) + 1;
      return true;
    });
  },
  async updatePlan(id, patch) {
    tx((db) => {
      const p = db.plans.find((x) => x.id === id);
      if (!p) return;
      const { inventory, ...rest } = patch;
      Object.assign(p, rest);
      if (inventory !== undefined) p.inventory_json = inventory ? seal(inventory) : null;
    });
  },
  async getPlaces(userId) {
    const u = load().users.find((x) => x.id === userId);
    return u?.places_json ? unseal<Place[]>(u.places_json) : [];
  },
  async setPlaces(userId, places) {
    tx((db) => {
      const u = db.users.find((x) => x.id === userId);
      if (u) u.places_json = places.length ? seal(places) : null;
    });
  },
  async getReminderPrefs(userId) {
    return load().users.find((x) => x.id === userId)?.reminder_prefs ?? DEFAULT_REMINDER_PREFS;
  },
  async setReminderPrefs(userId, prefs) {
    tx((db) => {
      const u = db.users.find((x) => x.id === userId);
      if (u) u.reminder_prefs = prefs;
    });
  },
  async listPlans(userId) {
    // Newest first; plans made in the same millisecond keep creation order (later first), like Supabase's microseconds.
    return load()
      .plans.map((p, i) => ({ p, i }))
      .filter(({ p }) => p.user_id === userId)
      .sort((a, b) => b.p.created_at.localeCompare(a.p.created_at) || b.i - a.i)
      .map(({ p }) => pOut(p));
  },
  async createToken(t) {
    tx((db) => void db.tokens.push(t));
  },
  async consumeToken(hash) {
    return tx((db) => {
      const t = db.tokens.find((x) => x.token_hash === hash);
      if (!t || t.used_at || new Date(t.expires_at) < new Date()) return null;
      t.used_at = now();
      return { ...t };
    });
  },
  async listCatalog() {
    return canonicalCatalogOrder(load().gear_catalog);
  },
  async upsertCatalogItem(item) {
    tx((db) => {
      const i = db.gear_catalog.findIndex((x) => x.id === item.id);
      if (i >= 0) db.gear_catalog[i] = item;
      else db.gear_catalog.push(item);
    });
  },
  async deleteCatalogItem(id) {
    tx((db) => void (db.gear_catalog = db.gear_catalog.filter((x) => x.id !== id)));
  },
  async latestRuleConstants() {
    const r = load().rule_constants;
    return r.length ? r[r.length - 1] : null;
  },
  async saveRuleConstants(overrides, by) {
    return tx((db) => {
      const row: RuleConstantsRow = { version: db.rule_constants.length + 1, overrides, created_by: by, created_at: now() };
      db.rule_constants.push(row);
      return row;
    });
  },
  async addEmailEvent(e) {
    tx((db) => void db.email_events.push({ ...e, id: newId() }));
  },
  async deleteEmailEventsOlderThan(days) {
    return tx((db) => {
      const cutoff = Date.now() - days * 86_400_000;
      const before = db.email_events.length;
      db.email_events = db.email_events.filter((e) => !(Date.parse(e.sent_at) < cutoff));
      return before - db.email_events.length;
    });
  },
  async hasEmailEvent(userId, type) {
    return load().email_events.some((e) => e.user_id === userId && e.type === type);
  },
  async listEmailEvents(userId) {
    return load().email_events.filter((e) => e.user_id === userId).sort((a, b) => a.sent_at.localeCompare(b.sent_at));
  },
  async rateLimit(key, limit, windowSec) {
    return tx((db) => {
      const t = Date.now();
      const r = db.rate_limits[key];
      if (!r || r.reset < t) {
        db.rate_limits[key] = { count: 1, reset: t + windowSec * 1000 };
        return true;
      }
      r.count++;
      return r.count <= limit;
    });
  },
  async stats(): Promise<Stats> {
    const db = load();
    const sent = db.email_events.filter((e) => e.type.startsWith("sent:")).length;
    return {
      signups: db.users.length,
      confirmed: db.users.filter((u) => u.double_opt_in_at).length,
      questionnairesStarted: db.questionnaires.length,
      questionnairesCompleted: db.questionnaires.filter((q) => q.complete).length,
      plansGenerated: db.plans.length,
      emailsSent: sent,
      emailOpens: db.email_events.filter((e) => e.type === "opened").length,
      unsubscribed: db.users.filter((u) => u.unsubscribed_at).length,
      plansWithEmail: db.plans.filter((p) => p.user_id).length,
      aiCopies: db.email_events.filter((e) => e.type === AI_COPY_EVENT).length,
      ...clickStats(db.email_events),
    };
  },
};
