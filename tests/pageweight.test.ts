import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanView } from "@/components/PlanView";
import { docForStage, docForWeb } from "@/lib/plan/stage";
import { stageChoice } from "@/lib/plan/short";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";

/**
 * Page weight (audit ENG-4). The web page no longer sends the other stages' printed data (used only by the PDF, fridge sheet and
 * email) to the browser. What is stored and printed is unchanged; what is on screen is identical.
 */
const KB = (n: number) => n / 1024;
const live = { rev: 1, ownedItems: [] as string[], haveAmounts: {} };

describe("page weight", () => {
  it("what the browser gets is smaller, renders exactly the same, and the stored plan is untouched", async () => {
    const rows: string[] = [];
    for (const p of PERSONAS) {
      const { document: full } = await buildPlan(p.a);
      const before = JSON.stringify(full);
      const doc = docForStage(full, stageChoice(undefined, full.overview));
      const web = docForWeb(doc);
      expect(JSON.stringify(full), `${p.name}: stored plan changed`).toBe(before);
      expect(web.overview?.stages?.some((s) => s.print), p.name).toBeFalsy();
      expect(doc.overview?.stages?.some((s) => s.print), `${p.name}: docForWeb must not edit its input`).toBeTruthy();
      const htmlFull = renderToStaticMarkup(createElement(PlanView, { doc, planId: "x", live }));
      const htmlWeb = renderToStaticMarkup(createElement(PlanView, { doc: web, planId: "x", live }));
      expect(htmlWeb, `${p.name}: the page changed`).toBe(htmlFull);
      const sent = KB(JSON.stringify(web).length), was = KB(JSON.stringify(doc).length);
      rows.push(`${p.name} doc ${was.toFixed(0)}->${sent.toFixed(0)}KB html ${KB(htmlWeb.length).toFixed(0)}KB`);
      expect(sent, `${p.name}: plan data sent to the browser`).toBeLessThan(SENT_CEILING_KB);
      expect(sent / was, p.name).toBeLessThan(0.6);
      expect(KB(htmlWeb.length), `${p.name}: rendered page`).toBeLessThan(HTML_CEILING_KB);
    }
    if (process.env.PAGEWEIGHT_LOG) fs.writeFileSync(process.env.PAGEWEIGHT_LOG, rows.join("\n"));
  }, 300_000);
});
const SENT_CEILING_KB = 125; // largest persona today: about 100
const HTML_CEILING_KB = 410; // largest persona today: about 405 (360 before PR S split the bundled items into single-product parts; was 380, raised with the owner's OK)
