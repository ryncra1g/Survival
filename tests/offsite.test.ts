import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { renderFridgeChecklist, fridgeContent } from "@/lib/pdf/FridgeChecklist";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import {
  FOLLOWUP_COPY,
  firstStepItems,
  renderConfirmEmail,
  renderConfirmReminder,
  renderFollowupEmail,
  renderLoginEmail,
  renderPlanEmail,
  renderReminderEmail,
} from "@/lib/email/render";
import { firstScreen, howToText, REASSURANCE } from "@/lib/plan/nextSteps";
const weekItems = (doc: Parameters<typeof firstScreen>[0]) => firstScreen(doc).week;
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";
import { EXACT, EXCLAIM, URGENCY } from "./helpers/copyRules";
import { pageTexts, squash } from "./helpers/pdfText";

/**
 * Everything that leaves the website (off-site design pass, docs/DESIGN.md): the plan PDF, the fridge checklist and
 * every email.
 */
const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/api/unsubscribe?u=1&s=x", mailingAddress: "123 Main St, Town, ST 00000" };
const pdfSafe = (t: string) => t.replace(/–/g, "\u0096");

describe("plan PDF", () => {
  it.each(PERSONAS.map((p) => [p.name, p.a] as const))("%s: page 1 has the reassurance and the first 3 short titles, in order", async (_n, a) => {
    const { document: doc } = await buildPlan(a);
    const [page1] = await pageTexts(await renderPlanPdf(doc));
    const t = squash(page1);
    expect(t).toContain(squash(REASSURANCE));
    expect(t).toContain(squash("Start with these 3"));
    const titles = weekItems(doc).slice(0, 3).map((i) => i.title ?? i.text);
    expect(titles).toHaveLength(3);
    const at = titles.map((title) => t.indexOf(squash(pdfSafe(title))));
    for (const [i, pos] of at.entries()) expect(pos, titles[i]).toBeGreaterThan(-1);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    // …with their "how to" details under each title (never the title again: tests below).
    for (const it of weekItems(doc).slice(0, 3)) {
      const how = howToText(it);
      if (how) expect(t, it.title).toContain(squash(pdfSafe(how)).slice(0, 40));
    }
  });
  it("keeps page numbers", async () => {
    const pages = await pageTexts(await renderPlanPdf((await buildPlan()).document));
    expect(pages.length).toBeGreaterThan(5);
  });
});

describe("fridge checklist", () => {
  it.each(PERSONAS.map((p) => [p.name, p.a] as const))("%s: exactly two pages (one sheet, double-sided), front and back as designed", async (_n, a) => {
    const { document: doc } = await buildPlan(a);
    const pdf = await renderFridgeChecklist(doc);
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(2);
    const [front, back] = (await pageTexts(pdf)).map(squash);
    const c = fridgeContent(doc);
    expect(c.first).toEqual(firstStepItems(doc));
    // Front: the first 3 steps, key amounts, contacts with blanks, and "Print double-sided" in small text.
    expect(front).toContain(squash("Print double-sided"));
    for (const s of c.first) expect(front).toContain(squash(pdfSafe(s)));
    expect(c.amounts.map((x) => x.label)).toEqual(expect.arrayContaining(["water to store", "calories of food", "cash on hand"]));
    for (const x of c.amounts) expect(front).toContain(squash(pdfSafe(x.value)));
    for (const l of c.contacts) expect(front).toContain(squash(l));
    expect(front).not.toContain(squash("Carbon monoxide:"));
    // Back: If… then…, "When a storm or outage is coming", the carbon monoxide rule.
    expect(c.ifThen.length).toBeGreaterThan(0);
    expect(c.day0.length).toBeGreaterThan(0);
    expect(back).toContain("Ifthen"); // the heading "If… then…" (WinAnsi writes the ellipsis as byte 0x85)
    expect(back).toContain(squash("When a storm or outage is coming"));
    expect(back).toContain(squash("Carbon monoxide:"));
    for (const r of c.ifThen) expect(back).toContain(squash(pdfSafe(r.then)).slice(0, 30));
    for (const t of c.day0) expect(back).toContain(squash(pdfSafe(t)).slice(0, 30));
  });
});

describe("the how-to never repeats the step title (web, PDF, email)", () => {
  it.each(PERSONAS.map((p) => [p.name, p.a] as const))("%s", async (_n, a) => {
    const { document: doc } = await buildPlan(a);
    const steps = weekItems(doc).filter((i) => i.title);
    expect(steps.length).toBeGreaterThan(0);
    for (const it of steps) {
      const how = howToText(it);
      if (how) expect(how.toLowerCase(), it.title).not.toContain(it.title!.toLowerCase());
    }
    // In the rendered PDF page 1 and the email, each of the first 3 titles appears once.
    const t = squash((await pageTexts(await renderPlanPdf(doc)))[0]);
    const e = renderPlanEmail(doc, { ...meta, planUrl: "p", pdfAttached: false });
    const before = e.html.slice(0, e.html.indexOf("data-button"));
    for (const title of firstStepItems(doc)) {
      expect(t.split(squash(pdfSafe(title))).length - 1, `PDF: ${title}`).toBe(1);
      const esc = title.replace(/&/g, "&amp;").replace(/'/g, "&#39;");
      expect(before.split(esc).length - 1, `email: ${title}`).toBe(1);
    }
  });
  it("examples: a text that starts with the title keeps only what follows; a restatement is dropped; extra detail stays", () => {
    expect(howToText({ title: "Test or install CO alarms: 4", text: "Test or install CO alarms: 4 (one per level plus outside sleeping areas)." })).toBe("One per level plus outside sleeping areas.");
    expect(howToText({ title: "Store 3 days of water: 12 gallons", text: "Store your first 3 days of water: 12 gallons." })).toBeNull();
    expect(howToText({ title: "Turn on emergency alerts", text: "Turn on Wireless Emergency Alerts and sign up for your county's alert system." })).toMatch(/sign up for your county/);
    expect(howToText({ title: "Same", text: "Same" })).toBeNull();
    expect(howToText({ text: "No title" })).toBeNull();
  });
});

describe("long URLs wrap", () => {
  it("every source URL in every plan breaks into short pieces that join back to the URL, and prints whole in the PDF", async () => {
    const { urlParts } = await import("@/lib/pdf/PlanPdf");
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan(p.a);
      const urls = new Set<string>();
      for (const s of doc.sections) for (const b of s.blocks) {
        if (b.type === "checklist") for (const i of b.items) if (i.link) urls.add(i.link.url);
        if (b.type === "help") for (const l of b.links) urls.add(l.url);
      }
      for (const u of urls) {
        const parts = urlParts(u);
        expect(parts.join(""), u).toBe(u);
        for (const part of parts) expect(part.length, `${u}: ${part}`).toBeLessThanOrEqual(48);
      }
    }
    // The longest URL in the sample prints in full on page 1, no hyphens added.
    const { document: doc } = await buildPlan(PERSONAS[0].a);
    const text = squash((await pageTexts(await renderPlanPdf(doc)))[0]);
    expect(text).toContain(squash("Storm-Surge-Zone-Interactive-Map"));
    expect(text).not.toMatch(/suf-|Depart-|Emer-/);
  });
});

describe("emails pass the design copy checks", () => {
  /** Safety instructions are direct by design (DESIGN.md C1): plan safety callouts and decision triggers are exempt. */
  const calm = (text: string) =>
    text
      .split("\n")
      .filter((l) => !/^SAFETY: |^IF .* -> /.test(l))
      .filter((l) => EXCLAIM.test(l) || URGENCY.some((re) => re.test(l)) || EXACT.test(l));

  const all = async () => {
    const plans = await Promise.all(PERSONAS.map(async (p) => ({ name: `plan: ${p.name}`, doc: (await buildPlan(p.a)).document })));
    return [
      ...plans.map((p) => ({ name: p.name, doc: p.doc, e: renderPlanEmail(p.doc, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true, planId: "abc" }) })),
      { name: "confirm", e: renderConfirmEmail("https://app.example/link", meta) },
      { name: "confirm reminder", e: renderConfirmReminder("https://app.example/link", meta) },
      { name: "sign-in", e: renderLoginEmail("https://app.example/link", meta) },
      ...(Object.keys(FOLLOWUP_COPY) as (keyof typeof FOLLOWUP_COPY)[]).map((k) => ({ name: `follow-up ${k}`, e: renderFollowupEmail(k, "https://app.example/plan/x", meta) })),
      { name: "maintenance reminder", e: renderReminderEmail([{ when: "Monthly", task: "Test CO and smoke alarms." }], "https://app.example/plan/x", meta) },
    ] as { name: string; doc?: Awaited<ReturnType<typeof buildPlan>>["document"]; e: { subject: string; html: string; text: string } }[];
  };

  it("calm subject lines: no urgency or fear words, no exclamation marks, no 'now'", async () => {
    for (const { name, e } of await all()) {
      expect(e.subject, name).not.toMatch(EXCLAIM);
      expect(e.subject, name).not.toMatch(/!|\bnow\b|\btoday\b|\burgent\b/i);
      for (const re of URGENCY) expect(e.subject, name).not.toMatch(re);
    }
  });
  it("copy: no exclamation marks, urgency words or 'exact' outside safety instructions (plain text and HTML)", async () => {
    for (const { name, e } of await all()) {
      expect(calm(e.text), `${name} (text)`).toEqual([]);
      const visible = e.html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "\n").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
      // Plan emails carry the decision triggers and safety callouts in HTML tables; their plain text (same content, with
      // the safety lines marked) is checked above, so the HTML check covers every other email.
      if (!name.startsWith("plan")) expect(calm(visible), `${name} (html)`).toEqual([]);
    }
  });
  it("one clear button per email", async () => {
    for (const { name, e } of await all()) expect((e.html.match(/data-button/g) ?? []).length, name).toBe(1);
  });
  it("the plan email opens with the reassurance and the first 3 steps, before the button; the plain text matches", async () => {
    for (const { name, doc, e } of (await all()).filter((x) => x.doc)) {
      const firstStepsAt = e.html.indexOf("data-first-steps");
      const buttonAt = e.html.indexOf("data-button");
      expect(firstStepsAt, name).toBeGreaterThan(-1);
      expect(firstStepsAt, name).toBeLessThan(buttonAt);
      const titles = firstStepItems(doc!);
      for (const t of titles) {
        const escaped = t.replace(/&/g, "&amp;").replace(/'/g, "&#39;");
        expect(e.html.indexOf(escaped), `${name}: ${t}`).toBeLessThan(buttonAt);
        // Plain text: the same steps, before "Open your plan".
        expect(e.text.indexOf(`[ ] ${t}`), `${name} (text): ${t}`).toBeGreaterThan(-1);
        expect(e.text.indexOf(`[ ] ${t}`)).toBeLessThan(e.text.indexOf("Open your plan:"));
      }
      expect(e.text.indexOf(REASSURANCE)).toBeLessThan(e.text.indexOf("Open your plan:"));
      expect(e.text).not.toMatch(/!!/);
    }
  });
  it("no Amazon links; unsubscribe and mailing address in every email, HTML and plain text", async () => {
    for (const { name, e } of await all()) {
      expect(e.html + e.text, name).not.toMatch(/amazon\.|amzn\./i);
      expect(e.html, name).toContain(meta.mailingAddress);
      expect(e.html, name).toContain(meta.unsubscribeUrl.replace(/&/g, "&amp;"));
      expect(e.text, name).toContain(meta.mailingAddress);
      expect(e.text, name).toContain(meta.unsubscribeUrl);
    }
  });
  it("supports dark mode and phone width", async () => {
    for (const { name, e } of await all()) {
      expect(e.html, name).toMatch(/<meta name="color-scheme" content="light dark">/);
      expect(e.html, name).toMatch(/@media \(prefers-color-scheme:dark\)/);
      expect(e.html, name).toMatch(/name="viewport" content="width=device-width/);
      expect(e.html, name).toMatch(/max-width:600px/);
    }
  });
});

describe("code review follow-ups (off-site pass)", () => {
  it("print and email use the web's first-screen rules: 'this one' for one step, no block for none, 'can wait' when more follow", async () => {
    const { firstScreen } = await import("@/lib/plan/nextSteps");
    const { document: doc } = await buildPlan(PERSONAS[0].a);
    const pr = doc.sections.find((s) => s.id === "priorities")!;
    // As on the web, the first screen takes the first 3 priority steps across stages: one This-week step still shows 3.
    const weekList = pr.blocks.find((b) => b.type === "checklist")!;
    if (weekList.type !== "checklist") throw new Error("no week list");
    const oneWeek = { ...doc, sections: doc.sections.map((s) => (s === pr ? { ...s, blocks: s.blocks.map((b) => (b === weekList ? { ...weekList, items: weekList.items.slice(0, 1) } : b)) } : s)) };
    expect(firstScreen(oneWeek).title).toBe("Start with these 3");
    expect(firstScreen(oneWeek).note).toBe("Everything else can wait.");
    // A plan with a single priority step: "Start with this one", and no "can wait" (nothing follows).
    const one = { ...doc, sections: doc.sections.map((s) => (s === pr ? { ...s, blocks: [{ type: "subheading" as const, text: "This week" }, { ...weekList, items: weekList.items.slice(0, 1) }] } : s)) };
    expect(firstScreen(one).title).toBe("Start with this one");
    expect(firstScreen(one).note).toBeNull();
    const e1 = renderPlanEmail(one, { ...meta, planUrl: "p", pdfAttached: false });
    expect(e1.html).toContain("Start with this one");
    expect(e1.text).toContain("START WITH THIS ONE");
    expect(squash((await pageTexts(await renderPlanPdf(one)))[0])).toContain(squash("Start with this one"));
    const none = { ...doc, sections: doc.sections.filter((s) => s.id !== "priorities") };
    expect(firstScreen(none).items).toEqual([]);
    const e0 = renderPlanEmail(none, { ...meta, planUrl: "p", pdfAttached: false });
    expect(e0.html).not.toMatch(/Start with these 0|data-first-steps/);
    expect(squash((await pageTexts(await renderPlanPdf(none)))[0])).not.toContain(squash("Start with these"));
    expect((await PDFDocument.load(await renderFridgeChecklist(none))).getPageCount()).toBe(2);
  }, 60_000); // it renders several PDFs, so it needs more than the default 5 seconds on a busy machine
  it("dark mode keeps the safety red and muted text inside the body (selectors beat .tx p)", () => {
    const e = renderConfirmEmail("https://link", meta);
    expect(e.html).toMatch(/\.tx \.dg,\.dg\{color:#f08a7e!important\}/);
    expect(e.html).toMatch(/\.tx \.mu,\.mu\{color:#a2afbc!important\}/);
  });
  it("the PDF renders in the order tests/priority.test.ts checks", async () => {
    const { pdfChapters, pdfSections } = await import("@/lib/pdf/PlanPdf");
    const { document: doc } = await buildPlan();
    expect(pdfSections(doc).map((s) => s.id)).toEqual(pdfChapters(doc).flatMap((c) => c.items.map((s) => s.id)));
  });
});

describe("review follow-ups (PR #20)", () => {
  it("the fridge sheet stays exactly two pages for a household with very long text", async () => {
    const { document: doc } = await buildPlan(PERSONAS[5].a);
    const long = "A very long sentence that keeps going to test that nothing spills onto a third page of the fridge sheet. ".repeat(3).trim();
    const stress = {
      ...doc,
      subtitle: doc.subtitle + " · " + long.slice(0, 60),
      sections: doc.sections.map((s) => ({
        ...s,
        blocks: s.blocks.map((b) => {
          if (b.type === "checklist" && (s.id === "priorities" || s.id === "day0")) return { ...b, items: b.items.map((i) => ({ ...i, title: i.title ? long.slice(0, 120) : i.title, text: i.text + " " + long })) };
          if (b.type === "ifthen") return { ...b, rows: b.rows.map((r) => ({ if: r.if + " " + long.slice(0, 80), then: r.then + " " + long })) };
          return b;
        }),
      })),
    };
    expect((await PDFDocument.load(await renderFridgeChecklist(stress))).getPageCount()).toBe(2);
  });
  it("two PDFs rendered at the same time don't mix their gear lists (no shared module state)", async () => {
    const [a, b] = await Promise.all([buildPlan(PERSONAS[0].a), buildPlan(PERSONAS[2].a)]);
    const [pa, pb] = await Promise.all([renderPlanPdf(a.document), renderPlanPdf(b.document)]);
    const [sa, sb] = [await renderPlanPdf(a.document), await renderPlanPdf(b.document)];
    // Same text, page by page, whether rendered together or one after the other.
    expect(await pageTexts(pa)).toEqual(await pageTexts(sa));
    expect(await pageTexts(pb)).toEqual(await pageTexts(sb));
  }, 60_000);
  it("howToText keeps an amount and never cuts a word", () => {
    // A restatement with a new number is information: it stays.
    expect(howToText({ title: "Store water for 3 days", text: "Store 12 gallons of water for 3 days" })).toBe("Store 12 gallons of water for 3 days");
    // "Test CO" is not the start of "Test COs …".
    expect(howToText({ title: "Test CO", text: "Test COs and smoke alarms monthly." })).toBe("Test COs and smoke alarms monthly.");
    // Other brackets are left alone.
    expect(howToText({ title: "Pack", text: "Pack (a) a bag and (b) a light." })).toBe("(a) a bag and (b) a light.");
  });
  it("the medical-device first step still says what to do in its title, and its text keeps both actions", async () => {
    const { document: doc } = await buildPlan(PERSONAS[3].a);
    const it = weekItems(doc)[0];
    expect(it.title).toMatch(/call/i);
    expect(it.text).toMatch(/register with your electric utility/);
  });
});
