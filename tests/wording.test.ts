import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanView } from "@/components/PlanView";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderPlanEmail } from "@/lib/email/render";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";
import { pageTexts } from "./helpers/pdfText";

/** Owner decision (2026-12-01): users read "check off" / "checked", never "tick". Code names and comments are unchanged. */
const TICK = /\btick(s|ed|ing)?\b/i;

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "node_modules" ? [] : files(path.join(dir, e.name))) : /\.(ts|tsx)$/.test(e.name) ? [path.join(dir, e.name)] : []));
}

describe("no user-facing 'tick'", () => {
  it("no string or JSX text in app/, components/ or lib/ says tick", () => {
    const bad: string[] = [];
    for (const f of ["app", "components", "lib"].flatMap((d) => files(d))) {
      const src = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
      src.split(/\r?\n/).forEach((line, i) => {
        const code = line.replace(/(^|\s)\/\/.*$/, "").replace(/\{\/\*.*\*\/\}/, "");
        if (TICK.test(code) && /["'`>]/.test(code)) bad.push(`${f}:${i + 1}: ${code.trim().slice(0, 120)}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it("the web plan, email, short PDF and fridge sheet never say tick", async () => {
    const live = { rev: 1, ownedItems: [] as string[], haveAmounts: {} };
    const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "x", planUrl: "https://app.example/plan/x", pdfAttached: true };
    for (const p of PERSONAS.slice(0, 3)) {
      const { document: doc } = await buildPlan(p.a);
      expect(renderToStaticMarkup(createElement(PlanView, { doc, planId: "x", live })).replace(/<[^>]+>/g, " "), p.name).not.toMatch(TICK);
      const e = renderPlanEmail(doc, { ...meta, stage: "w2" });
      expect(e.text, p.name).not.toMatch(TICK);
      expect((await pageTexts(await renderPlanPdf(doc, { stage: "w2" }))).join(" "), p.name).not.toMatch(TICK);
      expect((await pageTexts(await renderFridgeChecklist(doc, { stage: "w2" }))).join(" "), p.name).not.toMatch(TICK);
    }
  }, 300_000);
});
