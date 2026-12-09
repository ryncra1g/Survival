import type { NextConfig } from "next";
import { usingWorkingName, WORKING_NAME } from "./lib/brand";

// A production deploy must not ship under the retired working name (another app already uses it). The default name is now the chosen one, so this only trips if NEXT_PUBLIC_BRAND_NAME is set back to it.
// Vercel sets VERCEL_ENV; on other hosts set DEPLOY_ENV=production. Local and preview builds are unaffected.
if (usingWorkingName && (process.env.VERCEL_ENV === "production" || process.env.DEPLOY_ENV === "production")) {
  throw new Error(`NEXT_PUBLIC_BRAND_NAME is set to "${WORKING_NAME}" (the retired working name). Use the chosen product name (or leave it unset) for a production deploy.`);
}

/**
 * Content-Security-Policy in REPORT-ONLY mode: browsers report what it would block (to /api/csp-report) but block nothing.
 * Inline scripts and styles are allowed because Next.js adds them; Turnstile (Cloudflare) is the only outside script and frame.
 * Enforce it later, once the reports are clean. A tighter script policy would need per-request nonces.
 */
export const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "report-uri /api/csp-report",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer"],
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
