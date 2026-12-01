import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Privacy from "@/app/privacy/page";
import Terms from "@/app/terms/page";
import { TERMS_VERSION } from "@/lib/legal";
import { RETENTION } from "@/lib/retention";

/** The Terms and Privacy pages say what the app does (docs/review/legal-2026-11-30.md, owner-approved wording). */
const html = (c: () => React.ReactElement) => renderToStaticMarkup(c()).replace(/&#x27;|&#39;/g, "'").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("Terms and Privacy match the app", () => {
  const terms = html(() => createElement(Terms));
  const privacy = html(() => createElement(Privacy));

  it("the Terms version was bumped for the substantive changes", () => {
    expect(TERMS_VERSION).toBe("2026-11-30");
    expect(terms).toContain(`Version ${TERMS_VERSION}`);
  });
  it("Terms: export or delete needs a confirmed email, otherwise automatic deletion; the land confirmation", () => {
    expect(terms).toContain(`If you give your email and confirm it, you can export or delete your data any time`);
    expect(terms).toContain(`your plan is deleted automatically ${RETENTION.staleDays} days after you last used it`);
    expect(terms).toContain("you confirm it is yours or its owner has said you may use it");
    expect(terms).toContain("the plan never suggests public land");
  });
  it("Privacy: retention numbers match the cron's", () => {
    expect(privacy).toContain(`we delete your plan ${RETENTION.staleDays} days after you last used it`);
    expect(privacy).toContain(`Email delivery records are kept ${Math.round(RETENTION.emailEventDays / 30.4)} months`);
  });
  it("Privacy: health answers never go to the AI model; the AI gets a short description, not email, ZIP or health answers", () => {
    expect(privacy).toContain("never sent to an AI model");
    expect(privacy).toContain("it receives a short description of your home and area, never your email, ZIP code or health answers");
  });
  it("Privacy: says what the communications plan stores, and that a map link sends the address to Google Maps", () => {
    expect(privacy).toContain("What you type into the communications plan on your plan");
    expect(privacy).toContain("encrypted with your plan, and deleted with the plan after 30 days if you don't confirm an email, or when you delete your account");
    expect(privacy).toContain("never put in an email, sent to an AI model or used for marketing");
    expect(privacy).toContain("If you tap a map link, the address you typed is sent to Google Maps.");
  });
  it("Privacy: the new sections and the owner's template note are there", () => {
    for (const h of ["Cookies and storage on your device", "Who helps us run this", "How long we keep it", "Addresses"]) expect(privacy, h).toContain(h);
    for (const w of ["Supabase", "Resend", "Anthropic", "Cloudflare Turnstile"]) expect(privacy, w).toContain(w);
    expect(privacy).toContain("one cookie");
    expect(privacy).toContain("We never ask for a street address to build your plan");
    expect(privacy).toContain("If you give your email but don't confirm it, we send one reminder");
    expect(privacy).toContain("your account if you are signed in");
    expect(privacy).toContain("delivered, opened, bounced, marked as spam");
    expect(privacy).toContain("Template — have counsel review before launch.");
  });
});
