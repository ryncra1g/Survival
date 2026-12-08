import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { generatePlan } from "@/lib/plan/generate";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { DEFAULT_CONSTANTS, NEIGHBOR_CONTACT_ROWS } from "@/lib/rules/constants";
import { renderPlanEmail } from "@/lib/email/render";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { isAmazon } from "@/lib/affiliate";
import { groupIntoChapters } from "@/lib/plan/chapters";
import { PERSONAS } from "./fixtures/personas";
import { SAMPLE_HOUSEHOLD } from "./fixtures/households";
import { pageTexts, squash } from "./helpers/pdfText";

const NOW = new Date("2026-11-18");
const emailMeta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/api/unsubscribe?u=1&s=x", mailingAddress: "123 Main St, Town, ST 00000" };
const C = { ...DEFAULT_CONSTANTS, affiliate: { amazonTag: "test-20" } };
const households = [{ name: "sample", a: SAMPLE_HOUSEHOLD }, ...PERSONAS.map((p) => ({ name: p.name, a: p.a }))];
const plan = async (a: typeof SAMPLE_HOUSEHOLD) => (await generatePlan(a, C, SEED_CATALOG, { useLlm: false, now: NOW })).document;

const FORBIDDEN = /\b(weapons?|ammo|ammunition|guns?|firearms?|rifles?|pistols?|gangs?|looters?|looting|marauders?|barter|bartering|alcohol|cigarettes?|tactical|gray man|bug[- ]?out|doomsday|prepper|survivalist|armed|defend yourself)\b/i;
const FEAR = /\b(threat|dangerous neighbors?|neighbors? (?:will|may|might) (?:steal|attack)|safer in (?:the )?(?:city|cities|rural)|cities are safer|rural areas are safer)\b/i;

function textOf(b: Block): string[] {
  switch (b.type) {
    case "paragraph": case "subheading": return [b.text];
    case "bullets": return b.items;
    case "checklist": return b.items.flatMap((i) => [i.text, i.title ?? "", i.why ?? "", i.link?.label ?? ""]);
    case "callout": return [b.title, b.text];
    case "table": return [b.caption ?? "", ...b.columns, ...b.rows.flat()];
    case "help": return [b.note ?? "", ...b.links.map((l) => l.label)];
    default: return [];
  }
}
const section = (doc: PlanDocument, id: string) => doc.sections.find((s) => s.id === id);
const sectionText = (doc: PlanDocument, id: string) => { const s = section(doc, id)!; return [s.title, s.summary, ...s.blocks.flatMap(textOf)].join("\n"); };

describe("Your neighbors and Skills worth learning", () => {
  it("both sections are in every plan, in the People & plans chapter, and in the PDF and the email", async () => {
    for (const h of households) {
      const doc = await plan(h.a);
      expect(section(doc, "neighbors")?.title, h.name).toBe("Your neighbors");
      expect(section(doc, "skills")?.title, h.name).toBe("Skills worth learning");
      const ch = groupIntoChapters(doc.sections).find((c) => c.id === "people-plans")!;
      expect(ch.items.map((s) => s.id), h.name).toEqual(expect.arrayContaining(["neighbors", "skills"]));
    }
    const doc = await plan(SAMPLE_HOUSEHOLD);
    // The email is the short plan: it names the sections that live in the full plan (like Communications and Kids).
    const email = renderPlanEmail(doc, { ...emailMeta, planUrl: "https://app.example/plan/x", pdfAttached: true });
    expect(email.html.toLowerCase()).toContain("your neighbors");
    expect(email.html.toLowerCase()).toContain("skills worth learning");
    expect(email.text.toLowerCase()).toContain("your neighbors");
    expect(email.html).not.toMatch(/amazon|amzn/i);
    const full = squash((await pageTexts(await renderPlanPdf(doc, { full: true }))).join(" "));
    expect(full).toContain(squash("Your neighbors"));
    expect(full).toContain(squash("Skills worth learning"));
    expect(full).toContain(squash("Neighbor contacts"));
    expect(full).toContain(squash("If you smell gas"));
  }, 30000);

  it("the neighbor contacts box is blank, write-in-by-hand, with no stored fields", async () => {
    for (const h of households) {
      const doc = await plan(h.a);
      const t = section(doc, "neighbors")!.blocks.find((b) => b.type === "table");
      expect(t && t.type === "table", h.name).toBe(true);
      if (t?.type !== "table") continue;
      expect(t.blank, h.name).toBe(true);
      expect(t.fill, h.name).toBeUndefined();
      expect(t.rows.length, h.name).toBe(NEIGHBOR_CONTACT_ROWS);
      expect(t.rows.flat().every((c) => c === ""), h.name).toBe(true);
      // No free-text field anywhere in these two sections.
      expect(JSON.stringify([section(doc, "neighbors"), section(doc, "skills")]), h.name).not.toMatch(/"fill"/);
    }
  });

  it("the printable fridge sheet and the short plan have a hand-written neighbor line", async () => {
    const doc = await plan(SAMPLE_HOUSEHOLD);
    const sheet = squash((await pageTexts(await renderFridgeChecklist(doc))).join(" "));
    expect(sheet).toContain(squash("Neighbor (name and phone)"));
    const short = squash((await pageTexts(await renderPlanPdf(doc))).join(" "));
    expect(short).toContain(squash("Neighbor (name and phone)"));
  });

  it("calm wording: no weapons, tactical, barter or fear words, and no neighbor-as-threat or city-vs-rural claims", async () => {
    for (const h of households) {
      const doc = await plan(h.a);
      for (const id of ["neighbors", "skills"]) {
        const t = sectionText(doc, id);
        expect(t, `${h.name}/${id}`).not.toMatch(FORBIDDEN);
        expect(t, `${h.name}/${id}`).not.toMatch(FEAR);
        expect(t, `${h.name}/${id}`).not.toMatch(/\b(your|a) family\b/i);
      }
    }
  });

  it("no Amazon links, no gear to buy, no numbers of its own, no new steps without a link", async () => {
    for (const h of households) {
      const doc = await plan(h.a);
      for (const id of ["neighbors", "skills"]) {
        const s = section(doc, id)!;
        expect(JSON.stringify(s), `${h.name}/${id}`).not.toMatch(/amazon|amzn|tag=/i);
        for (const b of s.blocks) {
          if (b.type === "checklist") for (const i of b.items) {
            expect(i.buy, `${h.name}/${i.id}`).toBeUndefined();
            expect(!!(i.link || i.see), `${h.name}/${i.id}`).toBe(true);
            if (i.link) expect(isAmazon(i.link.url)).toBe(false);
            expect(i.text.replace(/911/g, ""), `${h.name}/${i.id}`).not.toMatch(/\d/);
          }
          if (b.type === "help") { expect(b.buy, `${h.name}/${id}`).toEqual([]); for (const l of b.links) expect(isAmazon(l.url)).toBe(false); }
        }
        // Plain text of the section has no digits at all (numbers come only from the rules engine).
        expect(sectionText(doc, id).replace(/911/g, ""), `${h.name}/${id}`).not.toMatch(/\d/);
      }
    }
  });

  it("gas: leave and call from outside; never a shutoff or relight procedure", async () => {
    for (const h of households) {
      const doc = await plan(h.a);
      const t = sectionText(doc, "skills");
      expect(t, h.name).toMatch(/smell gas/i);
      expect(t, h.name).toMatch(/leave right away/i);
      expect(t, h.name).toMatch(/911/);
      expect(t, h.name).toMatch(/Don't try to restore gas yourself/);
      expect(t, h.name).not.toMatch(/(turn|shut)(ing)? off (the |your )?gas|gas (main|meter|valve)|relight|pilot/i);
    }
  });

  it("the extinguisher step appears when the plan has one, and says to leave if unsure", async () => {
    const withIt = await plan(SAMPLE_HOUSEHOLD);
    const t = sectionText(withIt, "skills");
    if (/extinguisher/i.test(JSON.stringify(withIt.sections.flatMap((s) => s.blocks).filter((b) => b.type === "products")))) {
      expect(t).toMatch(/PASS/);
      expect(t).toMatch(/leave and call 911/);
    }
    const owned = await plan({ ...SAMPLE_HOUSEHOLD, ownedItems: ["extinguisher"] });
    expect(sectionText(owned, "skills")).toMatch(/PASS/);
  });

  it("answers tailor the wording: apartment, mobility or a powered device, first-aid skill", async () => {
    const base = { ...SAMPLE_HOUSEHOLD, homeType: "house" as const, elderlyOrMobility: false, poweredDevices: [], skills: [] as ("first_aid" | "camping" | "tools")[] };
    const apt = await plan({ ...base, homeType: "apartment" });
    expect(sectionText(apt, "neighbors")).toMatch(/on your floor or near your door/);
    expect(sectionText(apt, "skills")).toMatch(/building manager/);
    const house = await plan(base);
    expect(sectionText(house, "neighbors")).toMatch(/nearby households/);
    expect(sectionText(house, "skills")).toMatch(/main water shutoff valve/);
    const help = await plan({ ...base, elderlyOrMobility: true });
    expect(sectionText(help, "neighbors")).toMatch(/Ask a neighbor you trust to check on you/);
    expect(sectionText(house, "neighbors")).toMatch(/Agree on a simple check-in/);
    const trained = await plan({ ...base, skills: ["first_aid"] });
    expect(sectionText(trained, "skills")).toMatch(/Refresh your first aid and CPR/);
    expect(sectionText(house, "skills")).toMatch(/Take a first aid and CPR class/);
  });
});
