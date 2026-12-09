import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import GuidesIndex from "@/app/guides/page";
import { GuidePage } from "@/components/GuidePage";
import { menuItems } from "@/lib/menu";
import { LABELS } from "@/lib/answers/schema";
import { GUIDES, guidePath } from "@/lib/guides";
import { citedItems, pageText, uncitedText } from "@/lib/guides/collect";
import { EXAMPLE_PEOPLE, fullLb, WATER_EXAMPLES } from "@/lib/guides/examples";
import { maintenanceFor } from "@/lib/guides/maintenanceText";
import { GUIDES_LAST_REVIEWED, reviewedLabel } from "@/lib/guides/reviewed";
import { LEFT_OUT } from "@/lib/guides/leftOut";
import { LEAVE_TEXT } from "@/lib/plan/leaveText";
import { SMALL_CHILD_TEXT } from "@/lib/plan/smallChildren";
import { DEFAULT_CONSTANTS, FOOD_COLD_LIMIT_F, GO_FURTHER_DAYS, NEIGHBOR_CONTACT_ROWS, SMALL_CHILD_MAX_AGE } from "@/lib/rules/constants";
import { READY_DAYS } from "@/lib/rules/engine";
import { BLEACH_RULE, CO_RULE, INDOOR_HEATER_RULE, MED_RULE, TRANSFER_RULE } from "@/lib/safety/required";
import { lintText } from "@/lib/safety/linter";
import { guideSection, START, END } from "../scripts/guide-factcheck";
import { EXACT, EXCLAIM, URGENCY } from "./helpers/copyRules";

/**
 * /guides: the pages Amazon Associates and visitors read. Every number on a guide must come from the rules constants (or a string the
 * plan code already uses, or an engine-computed worked example), and every sentence that carries a safety instruction or a number
 * needs a FACTCHECK row.
 */
const render = (slug: string) => renderToStaticMarkup(createElement(GuidePage, { guide: GUIDES.find((g) => g.slug === slug)! }));
const FACTCHECK = readFileSync("docs/FACTCHECK.md", "utf8").replace(/\r\n/g, "\n");

/** Digit sequences, as plain numbers ("2,300" -> "2300"). */
const numbersIn = (s: string) => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => x.replace(/,/g, "").replace(/\.$/, ""));
const flatten = (v: unknown): string[] => (typeof v === "number" ? [String(v)] : Array.isArray(v) ? v.flatMap(flatten) : v && typeof v === "object" ? Object.values(v).flatMap(flatten) : []);

/** The allowlist: the rules constants, the named constants, the plan's own scenario labels, the engine-computed examples, and text the plan code already uses. */
const ALLOWED = new Set<string>([
  ...flatten(DEFAULT_CONSTANTS),
  ...[GO_FURTHER_DAYS, NEIGHBOR_CONTACT_ROWS, SMALL_CHILD_MAX_AGE, READY_DAYS, FOOD_COLD_LIMIT_F].map(String),
  ...Object.values(LABELS.scenarioDays).flatMap(numbersIn),
  ...Object.values(EXAMPLE_PEOPLE).map(String),
  ...WATER_EXAMPLES.flatMap((e) => flatten(e)),
  String(fullLb(DEFAULT_CONSTANTS.water.jugGallons)),
  ...[CO_RULE, TRANSFER_RULE, MED_RULE, BLEACH_RULE, INDOOR_HEATER_RULE, ...Object.values(LEAVE_TEXT), ...Object.values(SMALL_CHILD_TEXT)].flatMap(numbersIn),
  ...(["alarms", "generator", "rotate", "yearly", "review"] as const).flatMap((id) => numbersIn(`${maintenanceFor(id).when} ${maintenanceFor(id).task}`)),
]);

/** A sentence with none of these needs no fact-check row; one with a digit or a safety word does. */
const SAFETY_WORDS = /\b(never|always|must|unsafe|danger\w*|safe|safely|boil\w*|bleach|disinfect\w*|generators?|carbon monoxide|911|evacuat\w*|alarms?|fuel|discard|throw|toxic|poison\w*|dose|dosage|medicin\w*|medication|fire|flood\w*|stove\w*|oven|propane|gas)\b/i;

describe("guides: structure", () => {
  it("has guides, with unique slugs, titles and descriptions", () => {
    expect(GUIDES).toHaveLength(10);
    for (const k of ["slug", "title", "description"] as const) expect(new Set(GUIDES.map((g) => g[k])).size).toBe(GUIDES.length);
  });
  it.each(GUIDES.map((g) => [g.slug] as const))("%s renders with one h1, a Sources list, Last reviewed and a Build my plan button", (slug) => {
    const html = render(slug);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    const g = GUIDES.find((x) => x.slug === slug)!;
    expect(g.sources.length).toBeGreaterThanOrEqual(2);
    for (const s of g.sources) expect(s.url).toMatch(/^https:\/\/[^ ]+$/);
    expect(html).toContain(">Sources</h2>");
    expect(html).toContain(`Last reviewed: <time dateTime="${GUIDES_LAST_REVIEWED}">${reviewedLabel()}</time>`);
    expect(html).toMatch(/<a class="btn" href="\/start">Build my plan<\/a>/);
    expect(html).not.toMatch(/<form|<script|<input|<button/i);
    expect(g.summary.length).toBeGreaterThan(80);
  });
  it("the index lists every guide, with one h1 and the Last reviewed line", () => {
    const html = renderToStaticMarkup(createElement(GuidesIndex));
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    for (const g of GUIDES) expect(html).toContain(`href="${guidePath(g.slug)}"`);
    expect(html).toContain("Last reviewed:");
  });
  it("every related guide exists, and every guide is linked from another", () => {
    const slugs = new Set(GUIDES.map((g) => g.slug));
    for (const g of GUIDES) {
      expect(g.related.length, g.slug).toBeGreaterThan(0);
      for (const r of g.related) expect(slugs.has(r), `${g.slug} -> ${r}`).toBe(true);
    }
    for (const g of GUIDES) expect(GUIDES.some((o) => o !== g && o.related.includes(g.slug)), `nothing links to ${g.slug}`).toBe(true);
  });
  it("the menu, the footer and About link to /guides", () => {
    expect(menuItems({ signedIn: false, accounts: false })).toContainEqual({ label: "Guides", href: "/guides" });
    expect(readFileSync("app/layout.tsx", "utf8")).toContain('href="/guides"');
    expect(readFileSync("app/about/page.tsx", "utf8")).toContain('href="/guides"');
  });
  it("the sitemap lists /guides and every guide, and robots allows them", () => {
    const urls = sitemap().map((s) => s.url);
    for (const p of ["/guides", ...GUIDES.map((g) => guidePath(g.slug))]) expect(urls.some((u) => u.endsWith(p))).toBe(true);
    const r = robots().rules;
    const rule = Array.isArray(r) ? r[0] : r;
    expect(rule.allow).toContain("/guides");
    expect(rule.disallow).not.toContain("/guides");
  });
});

describe("guides: content rules", () => {
  it.each(GUIDES.map((g) => [g.slug] as const))("%s: safety linter finds nothing (weapons, dosing, indoor combustion, back-feeding)", (slug) => {
    const g = GUIDES.find((x) => x.slug === slug)!;
    expect(pageText(g).flatMap(lintText)).toEqual([]);
  });
  it.each(GUIDES.map((g) => [g.slug] as const))("%s: no Amazon, no buy links, no family assumptions, calm copy", (slug) => {
    const html = render(slug);
    expect(html).not.toMatch(/amazon|amzn|\/go\/|affiliate|\btag=/i);
    const g = GUIDES.find((x) => x.slug === slug)!;
    for (const t of pageText(g)) {
      expect(t, t).not.toMatch(/\b(your family|families|family members?)\b/i);
      expect(EXCLAIM.test(t) || EXACT.test(t) || URGENCY.some((re) => re.test(t)), t).toBe(false);
    }
  });
  it.each(GUIDES.map((g) => [g.slug] as const))("%s: every number comes from the rules constants, the plan's own text or an engine-computed example", (slug) => {
    const g = GUIDES.find((x) => x.slug === slug)!;
    const bad = pageText(g).flatMap((t) => numbersIn(t).filter((x) => !ALLOWED.has(x)).map((x) => `${x} in "${t.slice(0, 80)}"`));
    expect(bad).toEqual([]);
  });
  it("the allowlist is not empty and rejects a typed number", () => {
    expect(ALLOWED.has("20")).toBe(true);
    expect(ALLOWED.has("73")).toBe(false);
    expect(numbersIn("about 73 gallons").every((x) => ALLOWED.has(x))).toBe(false);
  });
});

describe("guides: FACTCHECK", () => {
  it.each(GUIDES.map((g) => [g.slug] as const))("%s: a sentence with a number or a safety instruction has a row; plain sentences have neither", (slug) => {
    const g = GUIDES.find((x) => x.slug === slug)!;
    const loose = uncitedText(g).filter((t) => /\d/.test(t) || SAFETY_WORDS.test(t));
    expect(loose).toEqual([]);
  });
  it("every cited row exists in docs/FACTCHECK.md; a GUIDE- row has a source and is listed with its exact text", () => {
    const a = FACTCHECK.indexOf(START);
    const b = FACTCHECK.indexOf(END);
    expect(a).toBeGreaterThan(0);
    const outside = FACTCHECK.slice(0, a);
    const generated = FACTCHECK.slice(a, b);
    for (const g of GUIDES)
      for (const c of citedItems(g)) {
        if (c.row.startsWith("GUIDE-")) {
          expect(c.src, c.row).toBeTruthy();
          expect(generated, c.row).toContain(`| ${c.row} |`);
        } else {
          expect(c.src, `${c.row} reuses an existing row, so it has no src of its own`).toBeUndefined();
          expect(outside, c.row).toContain(`| ${c.row} |`);
        }
      }
  });
  it("the generated FACTCHECK section is up to date (run: npx tsx scripts/guide-factcheck.ts)", () => {
    const a = FACTCHECK.indexOf(START);
    const b = FACTCHECK.indexOf(END) + END.length;
    expect(FACTCHECK.slice(a, b)).toBe(guideSection());
  });
  it("every guide GUIDE- row is 'needs owner' and no existing row was approved", () => {
    const rows = FACTCHECK.split("\n").filter((l) => l.startsWith("| GUIDE-"));
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.trim().endsWith("| needs owner |")).toBe(true);
    expect(FACTCHECK).not.toMatch(/\|\s*approved\s*\|\s*$/m);
  });
  it("lists what was left out for lack of a source", () => {
    expect(LEFT_OUT.length).toBeGreaterThan(0);
    for (const l of LEFT_OUT) expect(FACTCHECK).toContain(l.text);
  });
});
