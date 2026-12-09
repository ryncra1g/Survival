import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeLabels } from "@/lib/brandLabels";
import { BRAND, DEFAULT_NAME, WORKING_NAME, usingWorkingName } from "@/lib/brand";
import { pageTexts, squash } from "./helpers/pdfText";
import { buildPlan } from "./helpers/build";

/** The three surface names (lib/brandLabels.ts): they follow the product name, which is never hard-coded. */

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });

describe("no hard-coded product name", () => {
  it("app/, components/ and lib/ never spell the working name or a candidate name (except lib/brand.ts)", () => {
    const root = path.resolve(__dirname, "..");
    const hits: string[] = [];
    for (const d of ["app", "components", "lib"]) {
      for (const f of walk(path.join(root, d))) {
        if (f.endsWith(path.join("lib", "brand.ts"))) continue;
        const text = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
        if (/ReadyPlan|Beforehand|Porchlight|ReadyReport|Kinready|First Things/.test(text)) hits.push(path.relative(root, f));
      }
    }
    expect(hits).toEqual([]);
    expect(WORKING_NAME).toBe("ReadyPlan");
  });

  it("the chosen name is the default, and the retired working name is not in use", () => {
    expect(DEFAULT_NAME).toBe("Porchlight Prep");
    // (NEXT_PUBLIC_BRAND_NAME is not set in the unit tests.)
    expect(BRAND.name).toBe("Porchlight Prep");
    expect(BRAND.file).toBe("Porchlight-Prep");
    expect(BRAND.slug).toBe("porchlight-prep");
    expect(usingWorkingName).toBe(false);
  });

  it("the production guard still refuses the retired working name when it is set by hand", async () => {
    vi.stubEnv("NEXT_PUBLIC_BRAND_NAME", "ReadyPlan");
    vi.resetModules();
    const b = await import("@/lib/brand");
    expect(b.usingWorkingName).toBe(true);
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});

describe("labels read correctly for any name", () => {
  const names: [string, string][] = [
    ["Beforehand", "Beforehand"],
    ["Calm Prep", "Calm-Prep"],
    ["The Household Readiness Companion", "The-Household-Readiness-Companion"],
  ];
  it.each(names)("%s", (name, file) => {
    const l = makeLabels(name, file);
    expect(l.dashboard).toBe(`${name} dashboard`);
    expect(l.checklist).toBe(`${name} checklist`);
    expect(l.report).toBe(`${name} report`);
    for (const t of [l.dashboard, l.checklist, l.report]) expect(t).not.toMatch(/family|families|tick|!/i);
    expect(l.files.report(true)).toBe(`${file}-report-full`);
    expect(l.files.report(false)).toBe(`${file}-report-short`);
    expect(l.files.checklist).toBe(`${file}-checklist`);
    expect(`${l.files.reportAttachment}.pdf`).toMatch(/^[A-Za-z0-9-]+\.pdf$/);
  });
});

describe("PDFs and emails carry the labels", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  it.each(["Beforehand", "Calm Prep"])("with the name set to %s", async (name) => {
    vi.stubEnv("NEXT_PUBLIC_BRAND_NAME", name);
    vi.resetModules();
    const { renderPlanPdf } = await import("@/lib/pdf/PlanPdf");
    const { renderFridgeChecklist } = await import("@/lib/pdf/FridgeChecklist");
    const { renderPlanEmail } = await import("@/lib/email/render");
    const { document: doc } = await buildPlan();
    const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "123 Main St, Town, ST 00000", planUrl: "https://app.example/plan/x", pdfAttached: true };

    const plan = squash((await pageTexts(await renderPlanPdf(doc)))[0]);
    expect(plan).toContain(squash(`${name} report`));
    const fridge = squash((await pageTexts(await renderFridgeChecklist(doc)))[0]);
    expect(fridge).toContain(squash(`${name} checklist`));

    const email = renderPlanEmail(doc, meta);
    expect(email.subject).toContain(`${name} report`);
    for (const out of [email.html, email.text, email.subject]) expect(out).not.toMatch(/amazon\.|amzn\.|tag=/i);
  });
});
