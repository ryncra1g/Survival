import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { EMAIL_HARD_LIMIT, renderConfirmEmail, renderConfirmReminder, renderFollowupEmail, renderLoginEmail, renderPlanEmail, renderShortEmail } from "@/lib/email/render";
import { shortPlan } from "@/lib/plan/short";
import { LARGEST, PRINT_HOUSEHOLDS } from "./fixtures/largest";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { at, SAMPLE_HOUSEHOLD } from "./fixtures/households";

const meta = { appUrl: "https://app.example", unsubscribeUrl: "https://app.example/api/unsubscribe?u=1&s=x", mailingAddress: "123 Main St, Town, ST 00000" };

describe("emails", () => {
  it("the plan email stays under the 80 KB hard limit for the sample, one person and the largest household, and says where the full plan is", async () => {
    for (const [name, a] of PRINT_HOUSEHOLDS) {
      const r = await generatePlan(a, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
      const e = renderPlanEmail(r.document, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true });
      expect(Buffer.byteLength(e.html), name).toBeLessThan(EMAIL_HARD_LIMIT); // 80 KB (Gmail clips at about 102 KB)
      expect(EMAIL_HARD_LIMIT).toBe(80_000);
      const sp = shortPlan(r.document);
      for (const s of [...sp.staying, ...sp.leaving]) expect(e.html, `${name} ${s.id}`).toContain(s.title.replace(/&/g, "&amp;").replace(/'/g, "&#39;"));
      expect(e.html).toContain("The full plan, with every section and the complete shopping list, is online");
      expect(e.text).toContain("The full plan, with every section and the complete shopping list, is online");
      expect(e.html).toContain("Sources");
      expect(e.html).toContain("not professional");
      // no product links at all, so no Amazon links; one amber button
      expect(e.html).not.toMatch(/amazon\.|amzn\.|\/go\//i);
      expect(e.html.match(/data-button/g)?.length).toBe(1);
    }
  });

  it("the HTML and the plain-text email say the same things: where the rest is, what applies, Go further, and +N more", async () => {
    const r = await generatePlan(LARGEST, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const e = renderPlanEmail(r.document, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true });
    const sp = shortPlan(r.document);
    for (const out of [e.html, e.text]) {
      expect(out).toContain("Your Go further items are in the full plan.");
      const also = "Also in your full plan: " + sp.omittedTitles.join(", ") + ".";
      expect(out).toContain(out === e.html ? also.replace(/'/g, "&#39;") : also);
      expect(out).toContain("+"); // checklists cut for length end with "+N more in your full plan"
      expect(out).toMatch(/\+\d+ more in your full plan/);
    }
    expect(e.text).toContain("SHOPPING LIST: 2 WEEKS");
    expect(e.html).toContain("Shopping list: 2 weeks");
    expect(Buffer.byteLength(e.text)).toBeLessThan(EMAIL_HARD_LIMIT);
  });

  it("the plain-text email follows the same compact rules and size limit as the HTML", async () => {
    const r = await generatePlan(LARGEST, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const grown = {
      ...r.document,
      sections: r.document.sections.map((s) => ({ ...s, blocks: s.blocks.map((b) => (b.type === "checklist" ? { ...b, items: Array.from({ length: 9 }, () => b.items).flat().slice(0, 60) } : b)) })),
    };
    const m = { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true };
    const normal = renderShortEmail(grown, m, false);
    const compact = renderPlanEmail(grown, m, true);
    expect(Buffer.byteLength(compact.text)).toBeLessThan(Buffer.byteLength(normal.text));
    expect(compact.text).toContain("The item-by-item list is in your plan online.");
    expect(compact.html).toContain("The item-by-item list is in your plan online.");
    expect(normal.text).not.toContain("The item-by-item list is in your plan online.");
    // the same rules for both: the same sections, the same cut, the same limit
    for (const out of [compact.html, compact.text]) expect(out).toMatch(/\+\d+ more in your full plan/);
    expect(Buffer.byteLength(compact.text)).toBeLessThan(EMAIL_HARD_LIMIT);
  });

  it("past the limit, the email shrinks itself (fewer steps, no item-by-item list) instead of being clipped", async () => {
    const r = await generatePlan(LARGEST, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    // a plan that has grown: the same sections with a lot more steps and rules
    const grown = {
      ...r.document,
      sections: r.document.sections.map((s) => ({
        ...s,
        blocks: s.blocks.map((b) => (b.type === "checklist" ? { ...b, items: Array.from({ length: 9 }, () => b.items).flat().slice(0, 60) } : b)),
      })),
    };
    const full = renderPlanEmail(grown, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true }, true);
    const normal = renderShortEmail(grown, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true }, false);
    expect(Buffer.byteLength(normal.html)).toBeGreaterThan(Buffer.byteLength(full.html));
    expect(full.html).toContain("The item-by-item list is in your plan online.");
    // and with a plan that stays under the limit, nothing changes
    const calm = renderPlanEmail(r.document, { ...meta, planUrl: "https://app.example/plan/x", pdfAttached: true });
    expect(calm.html).not.toContain("The item-by-item list is in your plan online.");
  });

  it("every email has the mailing address and an unsubscribe link (CAN-SPAM)", async () => {
    const r = await generatePlan(SAMPLE_HOUSEHOLD, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const all = [
      renderPlanEmail(r.document, { ...meta, planUrl: "x", pdfAttached: true }),
      renderConfirmEmail("https://link", meta),
      renderLoginEmail("https://link", meta),
      renderConfirmReminder("https://link", meta),
      ...(["day1", "day3", "day30", "winter", "hurricane"] as const).map((k) => renderFollowupEmail(k, "https://plan", meta)),
    ];
    for (const e of all) {
      expect(e.html).toContain(meta.mailingAddress);
      expect(e.html).toContain(meta.unsubscribeUrl.replace(/&/g, "&amp;"));
      expect(e.text.length).toBeGreaterThan(20);
    }
  });
});

describe("email escaping (security review Low 3)", () => {
  const NAME = `O'Neil <b>&</b> "Kit"`;
  it("esc escapes ' < > & and \"", async () => {
    const { esc } = await import("@/lib/email/render");
    expect(esc(NAME)).toBe("O&#39;Neil &lt;b&gt;&amp;&lt;/b&gt; &quot;Kit&quot;");
    expect(esc("&amp;")).toBe("&amp;amp;"); // & first, so nothing is double-decoded
  });
  it("a name with ' < > & \" is escaped everywhere it appears in a rendered email", async () => {
    const r = await generatePlan(SAMPLE_HOUSEHOLD, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const doc = { ...r.document, title: `${NAME} plan`, sections: r.document.sections.map((s, i) => (i === 0 ? { ...s, title: NAME, summary: NAME } : s)) };
    const e = renderPlanEmail(doc, { ...meta, mailingAddress: NAME, planUrl: "https://app.example/plan/x", pdfAttached: false });
    expect(e.html).not.toContain(NAME);
    expect(e.html).not.toContain("<b>&</b>");
    expect(e.html).not.toContain(`O'Neil`);
    expect(e.html).toContain("O&#39;Neil &lt;b&gt;&amp;&lt;/b&gt; &quot;Kit&quot;");
  });
});
