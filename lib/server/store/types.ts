import type { PlanConsent } from "@/lib/legal";
import type { CatalogItem } from "@/lib/catalog/types";
import type { Inventory, Place, ReminderPrefs } from "@/lib/accountData";

export interface UserRow {
  id: string;
  email: string;
  consent_at: string;
  double_opt_in_at: string | null;
  unsubscribed_at: string | null;
  followups_opt_in: boolean;
  created_at: string;
}

export interface QuestionnaireRow {
  id: string;
  /** Null until the person gives their email at the end of the questionnaire. */
  user_id: string | null;
  /** Session that created it. Unconfirmed sessions can only see their own questionnaires. */
  session_nonce: string;
  /** Decrypted answers (draft or complete). Stored encrypted. */
  answers: Record<string, unknown>;
  complete: boolean;
  version: number;
  created_at: string;
  /** Answers last changed. The edit flow picks the "latest" questionnaire by this; opening a plan does not move it. */
  updated_at: string;
  /** The plan was last opened or used (migration 0012). With updated_at it sets the 30-day deletion: the later of the two counts. */
  last_used_at: string;
}

export interface PlanRow {
  id: string;
  questionnaire_id: string;
  /** Null until the person optionally gives their email on the plan page. */
  user_id: string | null;
  /** Decrypted. Stored encrypted. */
  computed_quantities: unknown;
  plan: unknown;
  pdf_url: string | null;
  emailed_at: string | null;
  writer: string;
  /** Checklist ticks: { "<checklist item id>": true }. Not sensitive (ids only), stored unencrypted. */
  checks?: Record<string, boolean>;
  /** How many times the plan has been rebuilt in place (migration 0011). With expectedVersion, replacePlan saves only if it still matches. */
  version?: number;
  /** Terms version + timestamps agreed before this plan was built (clickwrap + health-data consent). */
  consent?: PlanConsent | null;
  /** D2 (accounts track): the household's inventory for this plan. Decrypted; stored encrypted. */
  inventory?: Inventory | null;
  created_at: string;
}

export interface TokenRow {
  token_hash: string;
  user_id: string;
  purpose: "confirm" | "login";
  expires_at: string;
  used_at: string | null;
}

export interface EmailEventRow {
  id: string;
  user_id: string | null;
  type: string;
  provider_id: string | null;
  sent_at: string;
}

export interface RuleConstantsRow {
  version: number;
  overrides: unknown;
  created_by: string;
  created_at: string;
}

export interface Stats {
  signups: number;
  confirmed: number;
  questionnairesStarted: number;
  questionnairesCompleted: number;
  plansGenerated: number;
  emailsSent: number;
  emailOpens: number;
  unsubscribed: number;
  /** Plans whose owner gave an email (optional email capture). */
  plansWithEmail: number;
  affiliateClicks: number;
  /** D13: "Copy for your AI assistant" clicks, the signal for an in-app assistant later. */
  aiCopies: number;
  topClicks: { itemId: string; clicks: number }[];
}

export interface Store {
  getUserByEmail(email: string): Promise<UserRow | null>;
  getUser(id: string): Promise<UserRow | null>;
  createUser(u: Omit<UserRow, "id" | "created_at">): Promise<UserRow>;
  updateUser(id: string, patch: Partial<UserRow>): Promise<void>;
  listUsers(): Promise<UserRow[]>;
  /** GDPR/CCPA delete: user + all questionnaires, plans, tokens, events. */
  deleteUserCascade(id: string): Promise<void>;

  createQuestionnaire(q: Omit<QuestionnaireRow, "id" | "created_at" | "updated_at" | "last_used_at">): Promise<QuestionnaireRow>;
  getQuestionnaire(id: string): Promise<QuestionnaireRow | null>;
  updateQuestionnaire(id: string, patch: Partial<Pick<QuestionnaireRow, "answers" | "complete" | "user_id">>): Promise<void>;
  /**
   * Records that the plan built from this questionnaire was used (opened, checked off, edited), which restarts the
   * 30-day clock for plans with no confirmed email. Writes last_used_at only (never updated_at, so "latest" is unaffected),
   * at most once an hour per questionnaire.
   */
  touchQuestionnaire(id: string): Promise<void>;
  /** Privacy: remove questionnaires (and their plans) never linked to an email after N days. Returns count. */
  deleteStaleAnonQuestionnaires(olderThanDays: number): Promise<number>;
  listQuestionnaires(userId: string): Promise<QuestionnaireRow[]>;

  createPlan(p: Omit<PlanRow, "id" | "created_at">): Promise<PlanRow>;
  getPlan(id: string): Promise<PlanRow | null>;
  /** Replace what a plan says (live plan: the household changed what it owns). Ticks, consent, owner and email state stay. */
  replacePlan(id: string, next: { computed_quantities: unknown; plan: unknown; writer: string }, expectedVersion?: number): Promise<boolean>;
  updatePlan(id: string, patch: Partial<Pick<PlanRow, "pdf_url" | "emailed_at" | "user_id" | "checks" | "inventory">>): Promise<void>;

  /** D4 (accounts track): My places, encrypted per user. */
  getPlaces(userId: string): Promise<Place[]>;
  setPlaces(userId: string, places: Place[]): Promise<void>;
  /** D12 (accounts track): opt-in email reminder preferences, separate from marketing. */
  getReminderPrefs(userId: string): Promise<ReminderPrefs>;
  setReminderPrefs(userId: string, prefs: ReminderPrefs): Promise<void>;
  listPlans(userId: string): Promise<PlanRow[]>;

  createToken(t: TokenRow): Promise<void>;
  /** Atomically mark a token used; returns it if valid, unused and unexpired. */
  consumeToken(hash: string): Promise<TokenRow | null>;

  listCatalog(): Promise<CatalogItem[]>;
  upsertCatalogItem(item: CatalogItem): Promise<void>;
  deleteCatalogItem(id: string): Promise<void>;

  latestRuleConstants(): Promise<RuleConstantsRow | null>;
  saveRuleConstants(overrides: unknown, by: string): Promise<RuleConstantsRow>;

  addEmailEvent(e: Omit<EmailEventRow, "id">): Promise<void>;
  hasEmailEvent(userId: string, type: string): Promise<boolean>;
  /** Email delivery records (and click records) older than this many days are deleted (12 months, run by the daily cron). Returns how many. */
  deleteEmailEventsOlderThan(days: number): Promise<number>;
  listEmailEvents(userId: string): Promise<EmailEventRow[]>;

  /** Fixed-window rate limit. Returns true if the hit is allowed. */
  rateLimit(key: string, limit: number, windowSec: number): Promise<boolean>;

  stats(): Promise<Stats>;
}

/** D13: email_events type for a "Copy for your AI assistant" click (no new table; type is free text). */
export const AI_COPY_EVENT = "ai_copy";
