import "server-only";
import fs from "node:fs";
import path from "node:path";
import { Resend } from "resend";
import { BRAND } from "@/lib/brand";
import { env, isDemo, isProd } from "./env";

/**
 * Error alerts: an unhandled server error in production is emailed to OWNER_ALERT_EMAIL (route, time, error), with no personal data:
 * plan ids and other ids in the route are masked, the error message is scrubbed of emails, ids and digit runs, and nothing from the
 * request (headers, cookies, body, query) is included. Rate-limited so a failing route can't flood the inbox. Off when the env value
 * is missing, and outside production. This code never throws: an alert that fails is logged and dropped.
 */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const EMAIL = /[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/g;
const LONG_TOKEN = /\b[A-Za-z0-9_-]{24,}\b/g;
const DIGITS = /\d{5,}/g;

/** A short message without anything that could identify a household. */
export function scrub(text: string, max = 240): string {
  // Quoted text and JSON or array fragments (a parse or validation error can echo part of the answers) are dropped first.
  const clean = text
    .replace(/"[^"]*"|'[^']*'|`[^`]*`/g, "[text]")
    .replace(/\{[^}]*\}?|\[[^\]]*\]?/g, "[data]")
    .replace(EMAIL, "[email]").replace(UUID, "[id]").replace(LONG_TOKEN, "[token]").replace(DIGITS, "[number]").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

/** The route as a path without the query string and with ids masked: /plan/[id]/pdf */
export function maskPath(p: string): string {
  // Only plain words (letters and hyphens, up to 24 characters) stay; any other segment (an id, a token, a number) is masked.
  const path = (p.split("?")[0].split("#")[0] || "/").split("/").map((seg) => (seg === "" || /^[A-Za-z][A-Za-z-]{0,23}$/.test(seg) ? seg : "[id]")).join("/");
  return path || "/";
}

export interface RequestInfo { path: string; method: string }
export interface ErrorContext { routerKind?: string; routePath?: string; routeType?: string; renderSource?: string }

export function buildAlert(err: unknown, req: RequestInfo, ctx: ErrorContext, now: Date, suppressed = 0) {
  const e = err instanceof Error ? err : new Error(String(err));
  const route = maskPath(req.path);
  // (The digest is a hash of the error, not personal data: kept as is, so the owner can match it to the server logs.)
  const rawDigest = (err as { digest?: unknown })?.digest;
  const digest = typeof rawDigest === "string" && /^[\w-]{1,40}$/.test(rawDigest) ? rawDigest : "";
  const lines = [
    `Route: ${req.method} ${route}`,
    ...(ctx.routePath ? [`Route pattern: ${ctx.routePath}`] : []),
    ...(ctx.routeType ? [`Kind: ${ctx.routeType}${ctx.renderSource ? ` (${ctx.renderSource})` : ""}`] : []),
    `Time: ${now.toISOString()}`,
    `Error: ${scrub(e.name, 60)}: ${scrub(e.message)}`,
    ...(digest ? [`Digest: ${digest}`] : []),
    ...(suppressed ? [`${suppressed} similar or later error${suppressed === 1 ? " was" : "s were"} not emailed (rate limit) since the last alert.`] : []),
    "",
    "No personal data is included. Look the digest up in the server logs.",
  ];
  return { subject: `[${BRAND.name}] Server error: ${req.method} ${route}`.slice(0, 120), text: lines.join("\n"), signature: `${req.method} ${route} ${e.name} ${scrub(e.message, 80)}` };
}

/** At most `perHour` alerts an hour, and the same error (same route and message) at most once per `dedupeMs`. Per server instance (not shared between servers). A send is recorded only once it went out, so a failed send does not use up the limit. */
export function makeLimiter(opts: { perHour: number; dedupeMs: number } = { perHour: 6, dedupeMs: 30 * 60_000 }) {
  const sent: number[] = [];
  const seen = new Map<string, number>();
  let suppressed = 0;
  return {
    /** Returns how many were held back since the last alert when this one may be sent, else null (and counts it as held back). Call record() once it was sent. */
    allow(signature: string, nowMs: number): number | null {
      while (sent.length && nowMs - sent[0] > 3_600_000) sent.shift();
      for (const [k, t] of seen) if (nowMs - t > opts.dedupeMs) seen.delete(k);
      if (seen.has(signature) || sent.length >= opts.perHour) {
        suppressed++;
        return null;
      }
      return suppressed;
    },
    record(signature: string, nowMs: number) {
      sent.push(nowMs);
      seen.set(signature, nowMs);
      suppressed = 0;
    },
  };
}

type Send = (to: string, subject: string, text: string) => Promise<boolean>;

async function sendAlert(to: string, subject: string, text: string): Promise<boolean> {
  if (env.resendKey) {
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 8000));
    const r = await Promise.race([new Resend(env.resendKey).emails.send({ from: env.emailFrom, to, subject, text }), timeout]);
    if (r.error) console.error("[alert] send failed", r.error.name);
    return !r.error;
  }
  if (!isDemo) {
    console.error("[alert] OWNER_ALERT_EMAIL is set but there is no mail provider (RESEND_API_KEY): the alert was not sent:", subject);
    return false;
  }
  // Demo mode (no mail provider, no database): a file in the outbox, like the other emails.
  const dir = path.join(process.env.READYPLAN_DATA_DIR || path.join(process.cwd(), ".data"), "outbox");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${Date.now()}-error-alert.txt`), `To: ${to}\nSubject: ${subject}\n\n${text}\n`);
  console.log(`[alert:demo] ${subject}`);
  return true;
}

const limiter = makeLimiter();

export async function alertOwner(
  err: unknown,
  req: RequestInfo,
  ctx: ErrorContext = {},
  deps: { send?: Send; now?: Date; prod?: boolean; to?: string; limiter?: ReturnType<typeof makeLimiter> } = {},
): Promise<boolean> {
  try {
    const to = deps.to ?? env.ownerAlertEmail;
    if (!to || !(deps.prod ?? isProd)) return false; // off: no env value, or not production
    const now = deps.now ?? new Date();
    const a = buildAlert(err, req, ctx, now);
    const suppressed = (deps.limiter ?? limiter).allow(a.signature, now.getTime());
    if (suppressed === null) return false;
    const m = suppressed ? buildAlert(err, req, ctx, now, suppressed) : a;
    const ok = await (deps.send ?? sendAlert)(to, m.subject, m.text);
    if (ok) (deps.limiter ?? limiter).record(a.signature, now.getTime());
    return ok;
  } catch (e) {
    console.error("[alert] could not send", e instanceof Error ? e.name : "error");
    return false;
  }
}
