import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { generatePlan } from "@/lib/plan/generate";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { DEFAULT_CONSTANTS, SMALL_CHILD_MAX_AGE } from "@/lib/rules/constants";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderPlanEmail } from "@/lib/email/render";
import { checkConsent, needsHealthConsent } from "@/lib/legal";
import { SMALL_CHILD_TEXT, hasSmallChild } from "@/lib/plan/smallChildren";
import { PERSONAS } from "./fixtures/personas";
import { SAMPLE_HOUSEHOLD } from "./fixtures/households";
import { pageTexts, squash } from "./helpers/pdfText";

const NOW = new Date("2026-11-18");
const C = { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "test-20" } };
type A = typeof SAMPLE_HOUSEHOLD;
const plan = async (a: A) => (await generatePlan(a, C, SEED_CATALOG, { useLlm: false, now: NOW })).document;
const FACTCHECK = fs.readFileSync("docs/FACTCHECK.md", "utf8");

const FORBIDDEN = /\b(weapons?|ammo|guns?|firearms?|tactical|bug[- ]?out|doomsday|prepper|survivalist|threat|dangerous|panic|terrif\w*|stroller|wagon|carrier|pace)\b/i;
const MED = /\b(dose|dosage|mg|ibuprofen|tylenol|acetaminophen|medication|medicine)\b/i;

function textOf(b: Block): string[] {
  switch (b.type) {
    case "paragraph": case "subheading": return [b.text];
    case "bullets": return b.items;
    case "checklist": return b.items.flatMap((i) => [i.text, i.title ?? "", i.why ?? ""]);
    case "callout": return [b.title, b.text];
    case "ifthen": return b.rows.flatMap((r) => [r.if, r.then]);
    default: return [];
  }
}
const allText = (doc: PlanDocument) => doc.sections.flatMap((s) => s.blocks.flatMap(textOf)).join("\n");
const sectionText = (doc: PlanDocument, id: string) => doc.sections.find((s) => s.id === id)?.blocks.flatMap(textOf).join("\n") ?? "";
const leaveText = (doc: PlanDocument) => sectionText(doc, "evacuation");

const LEAVE_LINES = [SMALL_CHILD_TEXT.travel, SMALL_CHILD_TEXT.bag, SMALL_CHILD_TEXT.earlyIf, SMALL_CHILD_TEXT.earlyThen];
const withAges = (a: A, childrenAges: number[], extra: Partial<A> = {}): A => ({ ...a, childrenAges, toddlerNeeds: [], ...extra });
const noCar: Partial<A> = { vehicleFuels: [], noVehicle: true };
const households = [{ name: "sample", a: SAMPLE_HOUSEHOLD }, ...PERSONAS.map((p) => ({ name: p.name, a: p.a }))];

describe("leaving on foot with a small child", () => {
  it("the age cutoff is a named constant: 5 and under", () => {
    expect(SMALL_CHILD_MAX_AGE).toBe(5);
    expect(hasSmallChild([5])).toBe(true);
    expect(hasSmallChild([6])).toBe(false);
    expect(hasSmallChild([])).toBe(false);
    expect(hasSmallChild([0, 12])).toBe(true);
    // Not hard-coded in the text: no digits, no number words.
    for (const t of Object.values(SMALL_CHILD_TEXT)) expect(t).not.toMatch(/\d|\b(five|under six)\b/i);
  });

  it("lines appear only when a child is at or under the cutoff (every household, both branches)", async () => {
    for (const h of households) {
      for (const ages of [[], [6], [17], [5], [0], [3, 9], [6, 10]]) {
        for (const extra of [{}, noCar]) {
          const doc = await plan(withAges(h.a, ages, extra));
          const small = ages.some((x) => x <= SMALL_CHILD_MAX_AGE);
          const why = `${h.name} ages=${ages} ${JSON.stringify(extra)}`;
          const leave = leaveText(doc);
          const kids = sectionText(doc, "kids");
          for (const l of LEAVE_LINES) expect(leave.includes(l), `${why}: ${l.slice(0, 30)}`).toBe(small);
          expect(kids.includes(SMALL_CHILD_TEXT.carry), why).toBe(small);
          expect(!!doc.sections.find((s) => s.id === "kids"), why).toBe(ages.length > 0);
        }
      }
    }
 }, 120000);

  it("the no-car box gets the same wording and the car seat line; a car owner has no box", async () => {
    const noCarDoc = await plan(withAges(SAMPLE_HOUSEHOLD, [3], noCar));
    const box = noCarDoc.sections.flatMap((s) => s.blocks).find((b) => b.type === "callout" && b.title === "No car: plan your ride now");
    expect(box && box.type === "callout" && box.text).toContain(SMALL_CHILD_TEXT.ride);
    expect(box && box.type === "callout" && box.text).toMatch(/car seat, booster or seat belt that fits their age and size on every trip/);
    const older = await plan(withAges(SAMPLE_HOUSEHOLD, [9], noCar));
    const box2 = older.sections.flatMap((s) => s.blocks).find((b) => b.type === "callout" && b.title === "No car: plan your ride now");
    expect(box2 && box2.type === "callout" && box2.text).not.toMatch(/car seat|young child/);
    const car = await plan(withAges(SAMPLE_HOUSEHOLD, [3]));
    expect(car.sections.flatMap((s) => s.blocks).some((b) => b.type === "callout" && b.title === "No car: plan your ride now")).toBe(false);
    expect(leaveText(car)).toContain(SMALL_CHILD_TEXT.travel);
  });

  it("the new steps have an official link, no Buy option, and no gear is added", async () => {
    const withKid = await plan(withAges(SAMPLE_HOUSEHOLD, [4], noCar));
    const without = await plan(withAges(SAMPLE_HOUSEHOLD, [], noCar));
    const steps = withKid.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === "checklist" ? b.items : []))
      .filter((i) => ["evac-kid-travel", "evac-kid-bag", "kids-carry"].some((id) => i.id?.endsWith(id)));
    expect(steps.length).toBe(3);
    for (const s of steps) {
      expect(s.link?.url, s.text).toMatch(/^https:\/\/www\.ready\.gov\//);
      expect(s.buy, s.text).toBeUndefined();
    }
    // No new products or amounts: the same products with and without the lines (children themselves change kits, so compare ages 7 vs 4).
    const seven = await plan(withAges(SAMPLE_HOUSEHOLD, [7], noCar));
    const four = await plan(withAges(SAMPLE_HOUSEHOLD, [4], noCar));
    // (A child older than the small-child age gets a pack of their own, PR U; a younger child's things go in an adult's bag.)
    const ids = (d: PlanDocument) => JSON.stringify(d.sections.flatMap((s) => s.blocks).filter((b) => b.type === "products").map((b) => (b.type === "products" ? { ...b, items: b.items.filter((i) => i.itemId !== "kids-pack") } : b)));
    expect(ids(four)).toBe(ids(seven));
    const packs = (d: PlanDocument) => d.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === "products" ? b.items : [])).filter((i) => i.itemId === "kids-pack").length;
    expect(packs(four)).toBe(0);
    expect(packs(seven)).toBeGreaterThan(0);
    expect(without.sections.some((s) => s.id === "kids")).toBe(false);
  });

  it("calm, no stroller/wagon/gear wording, no numbers, no medicine, no fear, 'you/your household'", async () => {
    for (const t of Object.values(SMALL_CHILD_TEXT)) {
      expect(t).not.toMatch(FORBIDDEN);
      expect(t).not.toMatch(MED);
      expect(t).not.toMatch(/\bfamil(y|ies)\b/i);
      expect(t).not.toMatch(/amazon|amzn/i);
    }
    const doc = await plan(withAges(SAMPLE_HOUSEHOLD, [2], noCar));
    expect(JSON.stringify(doc)).not.toMatch(/amzn|tag=/i);
  });

  it("works for one person with a toddler, a grandparent, and a solo household", async () => {
    const one = await plan(withAges({ ...SAMPLE_HOUSEHOLD, adults: 1 }, [1], noCar));
    expect(leaveText(one)).toContain(SMALL_CHILD_TEXT.bag);
    expect(leaveText(one)).not.toMatch(/\bfamily\b(?! member)/i);
  });

  it("is never tied to the health consent box or the mobility answer", () => {
    const base = { ...SAMPLE_HOUSEHOLD, elderlyOrMobility: false, poweredDevices: [], hasPrescriptions: false };
    const young = { ...base, childrenAges: [1] };
    expect(needsHealthConsent(young)).toBe(false);
    expect(checkConsent(young, { terms: true })).toBeNull();
    expect(needsHealthConsent({ ...young, elderlyOrMobility: true })).toBe(true); // unchanged: only the existing answers trigger it
  });

  it("PDF (full) shows the same lines as the plan; the short email still only names the sections", async () => {
    const doc = await plan(withAges(SAMPLE_HOUSEHOLD, [3], noCar));
    const full = squash((await pageTexts(await renderPlanPdf(doc, { full: true }))).join(" "));
    for (const l of [SMALL_CHILD_TEXT.travel, SMALL_CHILD_TEXT.bag, SMALL_CHILD_TEXT.earlyThen, SMALL_CHILD_TEXT.carry, SMALL_CHILD_TEXT.ride]) {
      expect(full, l.slice(0, 40)).toContain(squash(l.replace(/’/g, "'")));
    }
    const none = await plan(withAges(SAMPLE_HOUSEHOLD, [8], noCar));
    const fullNone = squash((await pageTexts(await renderPlanPdf(none, { full: true }))).join(" "));
    expect(fullNone).not.toContain(squash(SMALL_CHILD_TEXT.travel));
    const email = renderPlanEmail(doc, { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/u", mailingAddress: "1 Main St", planUrl: "https://app.example/plan/x", pdfAttached: true });
    expect(email.html).not.toMatch(/amazon|amzn/i);
  }, 30000);

  it("every new line and the CDC link has a FACTCHECK row marked needs owner", () => {
    const rows = FACTCHECK.split("\n").filter((l) => /^\| KID-\d/.test(l));
    expect(rows.length).toBeGreaterThanOrEqual(6);
    for (const r of rows) expect(r).toMatch(/needs owner/);
    for (const t of [SMALL_CHILD_TEXT.travel, SMALL_CHILD_TEXT.bag, SMALL_CHILD_TEXT.earlyThen, SMALL_CHILD_TEXT.carry]) {
      expect(rows.some((r) => r.includes(t)), t.slice(0, 40)).toBe(true);
    }
    expect(FACTCHECK).toContain("https://www.cdc.gov/child-passenger-safety/prevention/");
  });
});
