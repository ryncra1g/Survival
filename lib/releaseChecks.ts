/** Checks the /release-check skill runs against the deploy environment (kept free of server-only code so scripts and tests can import it). */

/** The one rule for "is this address https": the cookie flag (lib/server/env.ts) and the release check both use it. */
export const isHttps = (url: string | undefined) => /^https:\/\//i.test((url ?? "").trim());

/** The production APP_URL must be https: session cookies are Secure only on https (lib/server/env.ts), and emails link to it. Returns an error message, or null when fine. */
export function checkAppUrl(appUrl: string | undefined): string | null {
  const v = (appUrl ?? "").trim();
  if (!v) return "APP_URL is not set. Set it to the production address, which must start with https://.";
  if (!isHttps(v)) return `APP_URL is "${v}". The production APP_URL must start with https:// (session cookies are Secure only on https).`;
  return null;
}
