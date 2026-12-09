/**
 * The product name lives here and nowhere else. Set NEXT_PUBLIC_BRAND_NAME at build time to override it (it renames every
 * page, email, PDF and file name at once); with nothing set the name is DEFAULT_NAME.
 *
 * DEFAULT_NAME is the chosen name (Porchlight Prep, chosen 2026-12-09; see docs/naming/DECISION.md). It is a name for the
 * website only for now; docs/naming/DECISION.md lists what is still open before any app or paid branding.
 *
 * WORKING_NAME is the retired placeholder. "ReadyPlan" is already used by another emergency-planning app, so a production
 * build (next.config.ts, /release-check) refuses to ship if the name is still, or is set back to, the working name.
 */
export const DEFAULT_NAME = "Porchlight Prep";
export const WORKING_NAME = "ReadyPlan";

const name = (process.env.NEXT_PUBLIC_BRAND_NAME ?? "").trim() || DEFAULT_NAME;

export const BRAND = {
  name,
  /** Filename-safe form, e.g. "Porchlight Prep" → "Porchlight-Prep", "Calm Prep" → "Calm-Prep". */
  file: name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan",
  /** Lowercase slug for examples and the HTTP header, e.g. "Porchlight Prep" → "porchlight-prep". */
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan",
} as const;

/** True only if the name is the retired working name (set back by hand). */
export const usingWorkingName = name === WORKING_NAME;
