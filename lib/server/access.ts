import "server-only";
import { isId } from "@/lib/ids";
import type { Session } from "./session";
import { slideSession } from "./session";
import { store, type PlanRow, type QuestionnaireRow } from "./store";

/**
 * Authorization: full sessions see all their data; the browser that built a plan sees it while it isn't in a
 * confirmed account. Security review M2: once the owner has confirmed their email, only that account's full
 * sessions can open it, so a shared computer (or someone who planted the plan) loses access.
 */
async function nonceStillCounts(userId: string | null): Promise<boolean> {
  if (!userId) return true;
  return !(await store.getUser(userId))?.double_opt_in_at;
}

export async function canAccessQuestionnaire(s: Session | null, q: QuestionnaireRow | null): Promise<boolean> {
  if (!s || !q) return false;
  if (s.scope === "full" && !!q.user_id && q.user_id === s.uid) return true;
  return q.session_nonce === s.nonce && (await nonceStillCounts(q.user_id)); // the browser session that created it
}

/**
 * Every way into a plan (opening it, check-offs, inventory, communications plan, recompute, downloads) comes through
 * here, so an allowed visit is where "last used" is recorded for the 30-day retention clock (Store.touchQuestionnaire).
 */
export async function loadPlanFor(s: Session | null, planId: string): Promise<PlanRow | null> {
  const p = await loadPlanForInner(s, planId); // a failure here is a real failure and still throws
  if (p) await recordUse(s, p.questionnaire_id);
  return p;
}

/**
 * "Last used" bookkeeping is best effort: the plan was already read, so a failed write (a database error on the touch, a
 * cookie that can't be set) must never fail the read. Logged with a fixed tag and the error's name only: no ids, no email,
 * no message text (messages can carry row data).
 */
async function recordUse(s: Session | null, questionnaireId: string): Promise<void> {
  try {
    await store.touchQuestionnaire(questionnaireId);
  } catch (e) {
    console.warn("[plan] last-used write failed:", e instanceof Error ? e.name : "error");
  }
  try {
    if (s) await slideSession(s); // the browser stays open as long as the plan is in use (up to MAX_SESSION_DAYS)
  } catch (e) {
    console.warn("[plan] session renewal failed:", e instanceof Error ? e.name : "error");
  }
}

async function loadPlanForInner(s: Session | null, planId: string): Promise<PlanRow | null> {
  if (!s || !isId(planId)) return null;
  const p = await store.getPlan(planId);
  if (!p) return null;
  if (s.scope === "full" && p.user_id && p.user_id === s.uid) return p;
  const q = await store.getQuestionnaire(p.questionnaire_id);
  return q && q.session_nonce === s.nonce && (await nonceStillCounts(p.user_id)) ? p : null; // the browser that built it
}
