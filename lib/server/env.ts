import "server-only";
import { BRAND } from "@/lib/brand";
import { isHttps } from "@/lib/releaseChecks";

/** Central env access. Demo mode = no Supabase configured: file-backed store, console email. */
export const env = {
  appUrl: process.env.APP_URL || "http://localhost:3000",
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  resendKey: process.env.RESEND_API_KEY || "",
  resendWebhookSecret: process.env.RESEND_WEBHOOK_SECRET || "",
  emailFrom: process.env.EMAIL_FROM || `${BRAND.name} <plans@example.com>`,
  mailingAddress: process.env.MAILING_ADDRESS || `${BRAND.name} · [Set MAILING_ADDRESS] · City, ST 00000`,
  turnstileSecret: process.env.TURNSTILE_SECRET_KEY || "",
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "",
  encryptionKey: process.env.APP_ENCRYPTION_KEY || "",
  sessionSecret: process.env.SESSION_SECRET || "",
  adminEmails: (process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
  cronSecret: process.env.CRON_SECRET || "",
  /** Optional: an https address the daily cron pings when it finishes (a free heartbeat monitor). Unset = off. */
  cronHeartbeatUrl: /^https:\/\//.test(process.env.CRON_HEARTBEAT_URL || "") ? process.env.CRON_HEARTBEAT_URL! : "",
  anthropicKey: process.env.ANTHROPIC_API_KEY || "",
  /** Where unhandled server errors are emailed (production only). Missing = alerts off. */
  ownerAlertEmail: (process.env.OWNER_ALERT_EMAIL || "").trim(),
};

export const isDemo = !env.supabaseUrl || !env.supabaseServiceKey;
export const isProd = process.env.NODE_ENV === "production";

/**
 * Cookies are marked Secure when the site's public address (APP_URL) is https, not by NODE_ENV: browsers drop a Secure cookie on
 * plain http, so a production build opened over http (a phone test on home wifi) would otherwise never keep its session.
 * Production APP_URL is https, so production behaviour is the same. Read at call time, so tests can change it.
 */
export const secureCookies = (appUrl: string = process.env.APP_URL || "http://localhost:3000") => isHttps(appUrl);

const DEV_KEY = "readyplan-dev-only-insecure-key-do-not-use-in-prod";
export function secret(name: "encryption" | "session"): string {
  const v = name === "encryption" ? env.encryptionKey : env.sessionSecret;
  if (v) return v;
  if (isProd && !isDemo) throw new Error(`Missing ${name === "encryption" ? "APP_ENCRYPTION_KEY" : "SESSION_SECRET"}`);
  return `${DEV_KEY}:${name}`;
}
