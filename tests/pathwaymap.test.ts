import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPathwayMap, loadAccepted, MAP_FILE } from "../scripts/pathway-map";
import { renderPlanEmail, renderFollowupEmail, renderConfirmEmail, renderLoginEmail, renderConfirmReminder } from "@/lib/email/render";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";
import { pageTexts } from "./helpers/pdfText";

/**
 * The pathway map (docs/PATHWAY_MAP.md) is generated from the engine and the plan builder: `npm run pathway-map`.
 * - it must match the code (regenerate and diff);
 * - every flag in its coverage section must be listed in docs/pathway-accepted.json, so a new one can't appear unnoticed;
 * - no Amazon link reaches anything that leaves the site (PDFs, emails).
 */
const norm = (t: string) => t.replace(/\r\n/g, "\n");

describe("pathway map", () => {
  it("docs/PATHWAY_MAP.md matches the code (run `npm run pathway-map` after changing an input, a rule or the catalog)", async () => {
    const { markdown } = await buildPathwayMap();
    expect(norm(fs.readFileSync(MAP_FILE, "utf8"))).toBe(norm(markdown));
  }, 120_000);

  it("every flag and every gap is listed in docs/pathway-accepted.json, and nothing stale is listed", async () => {
    const { flags, gapIds } = await buildPathwayMap();
    const listed = new Map(loadAccepted().map((e) => [e.key, e]));
    const wanted = [...flags.map((f) => f.key), ...gapIds.map((g) => `gap:${g}`)];
    expect(wanted.filter((k) => !listed.has(k)), "flags not listed (run `npm run pathway-map -- --sync-accepted`, then review them)").toEqual([]);
    expect([...listed.keys()].filter((k) => !wanted.includes(k)), "listed but no longer flagged").toEqual([]);
    // Only the kinds the owner has reviewed may pass as "accepted"; "open" ones are visible in the map summary.
    for (const [k, e] of listed) expect(["open", "accepted", "proposed", "approved", "declined"], k).toContain(e.status);
  }, 120_000);

  it("no flag is a safety-linter violation, a supply offered to someone who has it, or two items in one slot", async () => {
    const { flags } = await buildPathwayMap();
    expect(flags.filter((f) => ["lint", "owned-offered", "slot-duplicate"].includes(f.kind)).map((f) => f.text)).toEqual([]);
  }, 120_000);
});

describe("no Amazon links in anything that leaves the site", () => {
  const AMAZON = /amazon\.|amzn\./i;
  const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "1 Main St" };
  it("PDFs, the fridge checklist and every email, for every persona, with an affiliate tag set", async () => {
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan(p.a); // helpers/build uses TEST_CONSTANTS: amazonTag "test-20"
      const plan = await renderPlanPdf(doc); // the short plan (the default)
      const full = await renderPlanPdf(doc, { full: true }); // "Download the full plan"
      const fridge = await renderFridgeChecklist(doc);
      for (const [name, pdf] of [["short plan PDF", plan], ["full plan PDF", full], ["fridge checklist", fridge]] as const) {
        expect((await pageTexts(pdf)).join(" "), `${p.name}: ${name} text`).not.toMatch(AMAZON);
        expect(Buffer.from(pdf).toString("latin1"), `${p.name}: ${name} bytes (links, metadata)`).not.toMatch(AMAZON);
      }
      const email = renderPlanEmail(doc, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true, planId: "x" });
      expect(email.html + email.text, `${p.name}: plan email`).not.toMatch(AMAZON);
    }
    const { document: doc } = await buildPlan();
    const others = [renderConfirmEmail("https://app.example/l", meta), renderLoginEmail("https://app.example/l", meta), renderConfirmReminder("https://app.example/l", meta), ...(["day1", "day3", "day30", "winter", "hurricane"] as const).map((k) => renderFollowupEmail(k, "https://app.example/plan/x", meta))];
    for (const e of others) expect(e.html + e.text).not.toMatch(AMAZON);
    expect(doc.affiliateDisclosure, "the tag is set in this test, so the disclosure exists").toBeTruthy();
  }, 300_000);
});
