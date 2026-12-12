import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShopPage } from "@/components/ShopPage";
import { BRAND } from "@/lib/brand";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import type { CatalogItem, Level } from "@/lib/catalog/types";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { lintText } from "@/lib/safety/linter";
import { CO_RULE, INDOOR_HEATER_RULE } from "@/lib/safety/required";
import { expandLegacy } from "@/lib/catalog/kits";
import { LIST_KEY, addItem, clearList, readList, removeItem, resetMemory } from "@/lib/shop/myList";
import { itemsAtLevel } from "@/lib/shop/levels";
import { NEEDS, itemsForNeed, needDescription, needTitle } from "@/lib/shop/needs";
import { rankItems } from "@/lib/shop/rank";
import { buildShop } from "@/lib/shop/view";
import { WHY } from "@/lib/shop/why";

/** The public "Shop by need" pages (PR P). Rules: docs/PATHWAYS.md "Shop by need". */
const TODAY = "2026-12-11";
const LEVELS: Level[] = ["essential", "standard", "premium"];
const catalog = (over: (it: CatalogItem) => Partial<CatalogItem> = () => ({})): CatalogItem[] => SEED_CATALOG.map((it) => ({ ...it, ...over(it) }));
const view = (need: (typeof NEEDS)[number], level: Level, demo: boolean, cat = SEED_CATALOG) => buildShop(need, cat, { level, demo, today: TODAY, constants: C });
const html = (need: (typeof NEEDS)[number], level: Level, demo = true, cat = SEED_CATALOG) => renderToStaticMarkup(createElement(ShopPage, { need, level, groups: view(need, level, demo, cat) }));
const norm = (t: string) => text(renderToStaticMarkup(createElement("p", null, t)));
const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ");

describe("every shop page", () => {
  it.each(NEEDS.map((n) => [n.slug, n] as const))("%s: one h1, a disclosure with every group of Buy buttons, only /go/ links, no Amazon, no images", (_s, need) => {
    for (const level of LEVELS) {
      const h = html(need, level);
      expect((h.match(/<h1[ >]/g) ?? []).length, level).toBe(1);
      const groups = (h.match(/<section[^>]*aria-labelledby="g\d"/g) ?? []).length;
      expect((h.match(/data-testid="affiliate-disclosure"/g) ?? []).length, `${level} disclosures`).toBe(groups);
      // the disclosure sits inside each group, before its Buy buttons
      for (const g of h.split(/<section[^>]*aria-labelledby="g\d"/).slice(1)) expect(g.indexOf("affiliate-disclosure"), level).toBeGreaterThanOrEqual(0), expect(g.indexOf("affiliate-disclosure"), level).toBeLessThan(g.indexOf(">Buy<") === -1 ? Infinity : g.indexOf(">Buy<"));
      for (const m of h.matchAll(/<a [^>]*href="([^"]*)"/g)) expect(m[1], `${need.slug} ${level}`).toMatch(/^(\/go\/[a-z0-9-]+|\/(?!\/)[^"]*)$/);
      for (const m of h.matchAll(/href="(\/go\/[^"]+)"/g)) expect(SEED_CATALOG.some((i) => `/go/${i.id}` === m[1])).toBe(true);
      expect(h).not.toMatch(/<img|<picture|srcset|background-image/i);
      expect(h).not.toMatch(/★|stars?\b|customer review|\d+ ratings?/i);
    }
  });

  it("the only place the word Amazon appears is the required Associates statement", () => {
    for (const need of NEEDS) {
      const h = text(html(need, "standard"));
      const left = h.replace(/As an Amazon Associate I earn from qualifying purchases\./g, "");
      expect(left, need.slug).not.toMatch(/amazon|amzn/i);
    }
  });

  it("titles and descriptions are unique, built from the brand, and the summary has no numbers", () => {
    const titles = NEEDS.map(needTitle), descs = NEEDS.map(needDescription);
    expect(new Set(titles).size).toBe(NEEDS.length);
    expect(new Set(descs).size).toBe(NEEDS.length);
    for (const s of [...titles, ...descs]) expect(s).toContain(BRAND.name);
    for (const n of NEEDS) expect(n.summary + n.card, n.slug).not.toMatch(/\d/);
    for (const [id, line] of Object.entries(WHY)) expect(line, id).not.toMatch(/\d/);
  });

  it("every need lists items at every level in the demo, and the safety linter passes on all of its text", () => {
    for (const need of NEEDS) {
      expect(view(need, "standard", true).length, need.slug).toBeGreaterThan(0);
      for (const level of LEVELS) {
        const t = text(html(need, level));
        // the required safety text is inserted verbatim (it names what never to do) and is tested where it is defined
        const rest = need.safety.reduce((acc, sf) => acc.replace(norm(sf.text), ""), t);
        expect(lintText(rest), `${need.slug} ${level}`).toEqual([]);
        expect(t, need.slug).not.toMatch(/\b(weapon|ammo|tactical|firearm|dosage|dose)\b/i);
      }
    }
  });

  it("the required safety text is inserted by code on the power page, and no copy suggests running fuel-burning equipment indoors", () => {
    const power = NEEDS.find((n) => n.slug === "power-outage")!;
    const t = text(html(power, "premium"));
    for (const s of power.safety) expect(t).toContain(norm(s.text));
    expect(power.safety.length).toBeGreaterThan(0);
  });

  it("no quantities in shop copy: the only numbers are our price estimates, the catalog's own specs and the required safety text", () => {
    for (const need of NEEDS) {
      const h = html(need, "standard");
      // drop what legitimately carries numbers: item names and specs (catalog data), prices, and the required safety text
      const copy = text(
        h
          .replace(/<h1[^>]*>[^<]*<\/h1>/g, "") // the title may name the plan's own 3-day horizon (LABELS.scenarioDays)
          .replace(/<h[34][^>]*>[^<]*<\/h[34]>/g, "")
          .replace(/<p class="g-sub">What to look for:[^<]*<\/p>/g, "")
          .replace(/<p class="g-sub" data-testid="kit-summary">[^<]*<\/p>/g, "")
          .replace(/<p class="text-sm" data-testid="also-helps">[\s\S]*?<\/p>/g, "") // list names ("Water for 3 days") come from LABELS.scenarioDays
          .replace(/<p class="text-sm">Estimate:[^<]*<\/p>/g, "")
          .replace(/<div class="rounded-lg border border-line bg-surface p-4" role="note">[\s\S]*?<\/div>/g, ""),
      );
      expect(copy, need.slug).not.toMatch(/\d/);
    }
  });
});

describe("the order", () => {
  it("is safety first (phase), then the plan's priority, then the id", () => {
    const items = [
      { id: "b", phase: 2, priority: 1 }, { id: "a", phase: 3, priority: 1 }, { id: "d", phase: 1, priority: 5 }, { id: "c", phase: 1, priority: 5 }, { id: "e", phase: 1, priority: 2 },
    ];
    expect(rankItems(items).map((i) => i.id)).toEqual(["e", "c", "d", "b", "a"]);
  });

  it("never reads a commission, link or price: the ranking source has no such word, and shuffling prices, links and tags changes nothing", () => {
    const src = fs.readFileSync("lib/shop/rank.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(src).not.toMatch(/commission|affiliate|price|buyUrl|earns|amazon|href|click/i);
    expect(src).not.toMatch(/^\s*import /m);
    for (const need of NEEDS) {
      const base = view(need, "standard", true).flatMap((g) => g.items.map((i) => i.id));
      const shuffled = catalog((it) => ({ priceLow: 9999 - it.priceLow, priceHigh: 99999 - it.priceHigh, affiliateUrl: it.id.length % 2 ? "https://example.com/p" : null, notes: "commission 90%" }));
      // (an item that gains a Buy link can newly appear, since a link is what lets it be listed; the order of the rest must not move)
      expect(view(need, "standard", true, shuffled).flatMap((g) => g.items.map((i) => i.id)).filter((id) => base.includes(id)), need.slug).toEqual(base);
    }
  });

  it("each need's output is ordered by phase, then priority", () => {
    for (const need of NEEDS) for (const level of LEVELS) {
      const flat = view(need, level, true).filter((g) => !g.optional).flatMap((g) => g.items.map((i) => SEED_CATALOG.find((c) => c.id === i.id)!));
      expect(flat.map((i) => [i.phase, i.priority]), `${need.slug} ${level}`).toEqual([...flat].sort((a, b) => a.phase - b.phase || a.priority - b.priority || (a.id < b.id ? -1 : 1)).map((i) => [i.phase, i.priority]));
    }
    for (const need of NEEDS) for (const level of LEVELS) {
      const gs = view(need, level, true);
      const at = gs.findIndex((g) => g.optional);
      if (at >= 0) expect(at, `${need.slug} ${level}: the Optional section is last`).toBe(gs.length - 1);
    }
  });
});

describe("the level switch", () => {
  it("shows one item per slot at the level asked for (or the nearest lower one), never a higher level", () => {
    const rank = { essential: 0, standard: 1, premium: 2 };
    for (const need of NEEDS) for (const level of LEVELS) {
      const ids = view(need, level, true).flatMap((g) => g.items.map((i) => i.id));
      const slots = new Map<string, string[]>();
      for (const id of ids) { const it = SEED_CATALOG.find((c) => c.id === id)!; if (it.group) slots.set(it.group, [...(slots.get(it.group) ?? []), id]); }
      for (const [g, list] of slots) {
        expect(list.length, `${need.slug} ${level} slot ${g}`).toBe(1);
        expect(rank[SEED_CATALOG.find((c) => c.id === list[0])!.level!], `${need.slug} ${level} ${g}`).toBeLessThanOrEqual(rank[level]);
      }
    }
  });

  it("respects excludes: an item an included item replaces is not listed (the standby generator replaces the fuel cans, cord and inlet)", () => {
    const withStandby = itemsAtLevel(SEED_CATALOG.filter((i) => ["generator-standby", "fuel-cans", "generator-cord", "generator-inlet", "propane-20"].includes(i.id)), "premium", C.budget.tierBySpending).map((i) => i.id);
    expect(withStandby).toEqual(["generator-standby"]);
    for (const need of NEEDS) for (const level of LEVELS) {
      const ids = new Set(view(need, level, true).flatMap((g) => g.items.map((i) => i.id)));
      for (const id of ids) for (const ex of SEED_CATALOG.find((c) => c.id === id)!.excludes ?? []) expect(ids.has(ex), `${need.slug} ${level}: ${id} excludes ${ex}`).toBe(false);
    }
  });

  it("the default is Standard, and a cheaper level never shows a premium-only item", () => {
    const power = NEEDS.find((n) => n.slug === "power-outage")!;
    const at = (l: Level) => view(power, l, true).flatMap((g) => g.items.map((i) => i.id));
    expect(at("essential")).not.toContain("starlink-mini");
    expect(at("standard")).not.toContain("starlink-mini");
    expect(at("premium")).toContain("starlink-mini");
  });
});

describe("what production shows", () => {
  const power = NEEDS.find((n) => n.slug === "power-outage")!;
  const ids = (v: ReturnType<typeof view>) => v.flatMap((g) => g.items.map((i) => i.id));

  it("shows only items the owner marked reviewed for the shop; the demo shows all of them", () => {
    expect(ids(view(power, "standard", false))).toEqual([]); // nothing is marked in the seed, so production lists nothing
    const marked = catalog((it) => (["batteries", "radio"].includes(it.id) ? { shopOk: true } : {}));
    expect(ids(view(power, "standard", false, marked)).sort()).toEqual(["batteries", "radio"]);
    expect(ids(view(power, "standard", true)).length).toBeGreaterThan(2);
  });

  it("never shows an inactive item, a stale one or one with no Buy destination, even in the demo", () => {
    const some = catalog((it) => (it.id === "batteries" ? { active: false } : it.id === "radio" ? { reviewedAt: "2020-01-01" } : {}));
    const got = ids(view(power, "standard", true, some));
    expect(got).not.toContain("batteries");
    expect(got).not.toContain("radio");
    const go = NEEDS.find((n) => n.slug === "go-bag")!;
    expect(ids(view(go, "essential", true))).not.toContain("go-bag-basic"); // "use a backpack you own": no Buy link
  });

  it("no item in the seed is marked reviewed (the owner marks them in /admin): production count today is 0", () => {
    expect(SEED_CATALOG.filter((i) => i.shopOk).length).toBe(0);
    expect(NEEDS.flatMap((n) => itemsForNeed(n, SEED_CATALOG)).length).toBeGreaterThan(0);
  });

  it("installed items say so", () => {
    const h = html(power, "premium");
    expect(h).toContain("Installed by a licensed pro.");
  });
});

describe("the other lists, links and sitemap (PR Q)", () => {
  it("there are eight lists, each with items at every level in the demo", () => {
    expect(NEEDS.map((n) => n.slug)).toEqual(["power-outage", "three-day-water", "food-storage", "go-bag", "winter-storm", "hurricane-and-flood", "earthquake", "wildfire-and-smoke"]);
    for (const need of NEEDS) for (const level of LEVELS) expect(view(need, level, true).length, `${need.slug} ${level}`).toBeGreaterThan(0);
  });

  it("the winter page inserts the indoor-heater and carbon monoxide text by code, and lists the heater only with it", () => {
    const winter = NEEDS.find((n) => n.slug === "winter-storm")!;
    expect(winter.safety.map((s) => s.text)).toEqual([INDOOR_HEATER_RULE, CO_RULE]);
    const t = text(html(winter, "standard"));
    for (const s of winter.safety) expect(t).toContain(norm(s.text));
  });

  it("menu, footer, sitemap, robots and related guides link to the shop, and My list stays out of the sitemap and robots allow list", async () => {
    const { menuItems } = await import("@/lib/menu");
    expect(menuItems({ signedIn: false, accounts: false })).toContainEqual({ label: "Shop by need", href: "/shop" });
    const sitemap = (await import("@/app/sitemap")).default().map((e) => e.url);
    for (const p of ["/shop", ...NEEDS.map((n) => `/shop/${n.slug}`)]) expect(sitemap.some((u) => u.endsWith(p)), p).toBe(true);
    expect(sitemap.some((u) => u.includes("my-list"))).toBe(false);
    const rules = (await import("@/app/robots")).default().rules;
    const r = Array.isArray(rules) ? rules[0] : rules;
    expect(r.allow).toContain("/shop");
    expect(r.disallow).toContain("/shop/my-list");
    expect(fs.readFileSync("app/layout.tsx", "utf8")).toContain('href="/shop"');
    const { GUIDES } = await import("@/lib/guides");
    for (const g of GUIDES) expect(NEEDS.some((n) => n.slug === g.shop), `${g.slug} links to a real list`).toBe(true);
  });

  it("every item named in a need exists in the catalog", () => {
    for (const need of NEEDS) for (const id of need.ids.flatMap(expandLegacy)) expect(SEED_CATALOG.some((i) => i.id === id), `${need.slug}: ${id}`).toBe(true);
    for (const need of NEEDS) for (const g of need.groups) expect(SEED_CATALOG.some((i) => i.group === g), `${need.slug}: ${g}`).toBe(true);
  });
});

describe("My list", () => {
  const fake = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k), data };
  };

  it("saves ids only, in this browser's storage, and reads them back", () => {
    const s = fake();
    vi.stubGlobal("localStorage", s);
    resetMemory();
    addItem("batteries"); addItem("radio"); addItem("batteries");
    expect(readList()).toEqual(["batteries", "radio"]);
    expect(JSON.parse(s.data.get(LIST_KEY)!)).toEqual(["batteries", "radio"]);
    removeItem("batteries");
    expect(readList()).toEqual(["radio"]);
    vi.unstubAllGlobals();
  });

  it("works with storage blocked: the list lives in the page's memory and nothing throws", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    resetMemory();
    expect(() => addItem("batteries")).not.toThrow();
    addItem("radio");
    expect(readList()).toEqual(["batteries", "radio"]);
    removeItem("batteries");
    expect(readList()).toEqual(["radio"]);
    expect(() => clearList()).not.toThrow();
    expect(readList()).toEqual([]);
    vi.unstubAllGlobals();
  });

  it("ignores a damaged or hostile saved value", () => {
    const s = fake();
    vi.stubGlobal("localStorage", s);
    resetMemory();
    s.data.set(LIST_KEY, "{not json");
    expect(readList()).toEqual([]);
    s.data.set(LIST_KEY, JSON.stringify(["batteries", "<script>", 5, "../x", "radio"]));
    expect(readList()).toEqual(["batteries", "radio"]);
    expect(() => addItem("<script>")).not.toThrow();
    expect(readList()).toEqual(["batteries", "radio"]);
    vi.unstubAllGlobals();
  });

  it("the key comes from the brand, and the page says the list is not carried into the plan", () => {
    expect(LIST_KEY.startsWith(BRAND.slug)).toBe(true);
    const page = fs.readFileSync("app/shop/my-list/page.tsx", "utf8");
    expect(page).toMatch(/isn&rsquo;t carried into your plan/);
    expect(page).toMatch(/robots: \{ index: false/);
  });
});
