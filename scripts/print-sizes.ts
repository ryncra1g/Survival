/**
 * Page counts and email sizes for the sample, solo and largest households (PR 7).
 *   npx tsx scripts/print-sizes.ts            -> prints a table
 * The short plan is the default; "full" is the complete PDF ("Download the full plan").
 */
import { PDFDocument } from "pdf-lib";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { renderPlanEmail } from "@/lib/email/render";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { PRINT_HOUSEHOLDS } from "../tests/fixtures/largest";

const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/api/unsubscribe?u=1&s=x", mailingAddress: "123 Main St, Town, ST 00000" };
const pages = async (b: Buffer) => (await PDFDocument.load(b)).getPageCount();
(async () => {
  const rows: string[] = ["| Household | Full PDF pages | Short PDF pages | Fridge pages | Email (KB) | Email text (KB) |", "|---|---|---|---|---|---|"];
  for (const [name, a] of PRINT_HOUSEHOLDS) {
    const r = await generatePlan(a, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const full = await pages(await renderPlanPdf(r.document, { full: true }));
    const short = await pages(await renderPlanPdf(r.document));
    const fridge = await pages(await renderFridgeChecklist(r.document));
    const e = renderPlanEmail(r.document, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true });
    rows.push(`| ${name} | ${full} | ${short} | ${fridge} | ${(Buffer.byteLength(e.html) / 1000).toFixed(1)} | ${(Buffer.byteLength(e.text) / 1000).toFixed(1)} |`);
  }
  console.log(rows.join("\n"));
})();
