/** Writes the sample's short PDF, fridge sheet and email to a folder, for the review images: npx tsx scripts/review-print.ts <dir> */
import fs from "node:fs";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { renderPlanEmail } from "@/lib/email/render";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { SAMPLE_HOUSEHOLD } from "../tests/fixtures/households";
(async () => {
  const out = process.argv[2];
  const { document: doc } = await generatePlan(SAMPLE_HOUSEHOLD, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
  fs.writeFileSync(`${out}/short.pdf`, await renderPlanPdf(doc, { planUrl: "https://app.example/plan/abc" }));
  fs.writeFileSync(`${out}/fridge.pdf`, await renderFridgeChecklist(doc, { planUrl: "https://app.example/plan/abc" }));
  const e = renderPlanEmail(doc, { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "123 Main St, Town, ST 00000", planUrl: "https://app.example/plan/abc", pdfAttached: true });
  fs.writeFileSync(`${out}/email.html`, e.html);
})();
