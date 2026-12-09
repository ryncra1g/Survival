import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { hmac, hmacEqual, randomToken } from "./crypto";
import { env, isProd, secureCookies } from "./env";

/**
 * Signed session cookie (HMAC-SHA256). Three scopes:
 *  - "anon": building a plan without an email (uid is ""). Sees only what this browser created.
 *  - "draft": created at email signup before the address is confirmed. Can only see
 *    questionnaires/plans created by this same session (nonce), so typing someone else's
 *    email never exposes their data.
 *  - "full": created by clicking a magic link. Can see all of the user's data.
 */
export interface Session {
  uid: string;
  nonce: string;
  scope: "anon" | "draft" | "full";
  exp: number;
  /** When the session was first made (ms). Old cookies have none: it is taken as exp minus the 30 days they were issued for. */
  iat?: number;
  /** When the cookie was last issued (ms): a used plan's cookie is re-issued at most once a day. */
  ren?: number;
}
/**
 * The shape a session cookie must have: these four fields with these types. Unknown fields are stripped, not
 * rejected, so a release that adds a field can be rolled back (or run beside an older one) without signing people out.
 */
const SessionSchema = z
  .object({
    uid: z.string().max(64),
    nonce: z.string().min(1).max(64),
    scope: z.enum(["anon", "draft", "full"]),
    exp: z.number().int().positive(),
    iat: z.number().int().positive().optional(),
    ren: z.number().int().positive().optional(),
  })
  .strip();
const NAME = "rp_session";
const DAYS = { anon: 30, draft: 30, full: 30 };
/**
 * A plan in use keeps its browser open: the cookie is renewed for another 30 days when the plan is used (see slideSession), but
 * never beyond this many days from when the session was first made. 90 days = three renewals' worth: a household that opens its
 * plan about monthly keeps it for a season, while a cookie left on a shared or lent computer still ends on a known date, whatever
 * anyone does with it. Only anonymous and draft sessions slide (the ones that hold a plan with no confirmed email).
 */
export const MAX_SESSION_DAYS = 90;
/** The cookie is re-issued at most this often. */
export const RENEW_AFTER_MS = 86_400_000;
const DAY_MS = 86_400_000;

export function encodeSession(s: Session): string {
  const body = Buffer.from(JSON.stringify(s)).toString("base64url");
  return `${body}.${hmac(body)}`;
}
export function decodeSession(raw: string | undefined): Session | null {
  if (!raw) return null;
  try {
    const parts = raw.split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    if (!body || !sig || !hmacEqual(sig, hmac(body))) return null;
    // Security review Low 5: a valid signature isn't enough; the contents must have the expected shape.
    const s = SessionSchema.safeParse(JSON.parse(Buffer.from(body, "base64url").toString("utf8")));
    if (!s.success) return null;
    const now = Date.now();
    // The signed expiry, and the hard cap from creation (even if an exp were ever set later than the cap allows).
    if (s.data.exp <= now) return null;
    if (s.data.iat && now > s.data.iat + MAX_SESSION_DAYS * DAY_MS) return null;
    return s.data;
  } catch {
    return null; // anything malformed is signed out, never a 500
  }
}

export async function getSession(): Promise<Session | null> {
  return decodeSession((await cookies()).get(NAME)?.value);
}

export async function setSession(uid: string, scope: Session["scope"], nonce = randomToken(12)): Promise<Session> {
  const now = Date.now();
  const s: Session = { uid, nonce, scope, exp: now + DAYS[scope] * DAY_MS, iat: now, ren: now };
  const secure = secureCookies();
  if (isProd && !secure) console.warn("[session] APP_URL is not https: the session cookie is not marked Secure. Set APP_URL to the https address.");
  (await cookies()).set(NAME, encodeSession(s), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: DAYS[scope] * 86_400,
  });
  return s;
}

/**
 * Called when an allowed visit uses a plan (lib/server/access.ts loadPlanFor, so opening it, check-offs, inventory, the
 * communications plan, live changes and downloads all count; the same events that restart the 30-day server clock). Re-issues
 * the cookie with a fresh 30 days: only for an anonymous or draft session, at most once a day, and never past MAX_SESSION_DAYS
 * from when the session was made. The nonce, uid and scope are unchanged. Returns the new session, or null if nothing changed.
 * Best effort: where cookies can't be set (a page being rendered) it does nothing; the plan page also calls the open route.
 */
export async function slideSession(s: Session, now = Date.now()): Promise<Session | null> {
  if (s.scope === "full") return null;
  const created = s.iat ?? s.exp - DAYS[s.scope] * DAY_MS;
  const issued = s.ren ?? created;
  if (now - issued < RENEW_AFTER_MS) return null;
  const exp = Math.min(now + DAYS[s.scope] * DAY_MS, created + MAX_SESSION_DAYS * DAY_MS);
  if (exp <= s.exp) return null; // already as far out as the cap allows
  const next: Session = { ...s, exp, iat: created, ren: now };
  try {
    (await cookies()).set(NAME, encodeSession(next), { httpOnly: true, secure: secureCookies(), sameSite: "lax", path: "/", maxAge: Math.floor((exp - now) / 1000) });
  } catch {
    return null; // cookies are read-only while a page renders
  }
  return next;
}

export async function clearSession() {
  (await cookies()).delete(NAME);
}

export function isAdmin(email: string | undefined | null): boolean {
  return !!email && env.adminEmails.includes(email.toLowerCase());
}
