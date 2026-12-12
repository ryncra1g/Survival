import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShopPage } from "@/components/ShopPage";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { groupByKit } from "@/lib/catalog/kitGroups";
import { KIT_OF, OPTIONAL_HEADING } from "@/lib/catalog/kits";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C, SMALL_CHILD_MAX_AGE } from "@/lib/rules/constants";
import { NEEDS } from "@/lib/shop/needs";
import { buildShop } from "@/lib/shop/view";
import { PERSONAS } from "./fixtures/personas";
import { SAMPLE_HOUSEHOLD, at } from "./fixtures/households";
import type { Answers } from "@/lib/answers/schema";

/** PR U: the child's go-bag, one lantern by default, and optional extras (a backup lantern, the seismic gas valve). */
const NOW = new Date("2026-11-18");
const plan = (a: Answers, cat = SEED_CATALOG) => generatePlan(a, C, cat, { useLlm: false, now: NOW });
type Plan = Awaited<ReturnType<typeof plan>>;
const all = (r: Plan) => [...r.computed.budget.picks, ...r.computed.budget.deferred];
const byId = new Map(SEED_CATALOG.map((i) => [i.id, i]));
const SEATTLE = PERSONAS.find((p) => p.name === "Sam & Lee")!.a;
const withAges = (ages: number[]) => at({ ...SAMPLE_HOUSEHOLD, childrenAges: ages, toddlerNeeds: [] }) as Answers;
const packs = async (ages: number[]) => all(await plan(withAges(ages))).find((p) => p.item.id === "kids-pack")?.need ?? 0;

describe("the child's go-bag", () => {
  it("one for each child older than the small-child age (hand-computed); a younger child's things go in an adult's bag", async () => {
    expect(SMALL_CHILD_MAX_AGE).toBe(5);
    expect(await packs([3, 7, 10])).toBe(2); // 7 and 10 are older than 5; 3 is not
    expect(await packs([2, 5])).toBe(0); // 5 is "5 or younger"
    expect(await packs([6])).toBe(1);
    expect(await packs([6, 6, 12, 17])).toBe(4);
    expect(await packs([])).toBe(0);
  });

  it("is shown only to households with an older child, in the Go-bags card next to the adult go-bag, with the plan's own words in its spec", async () => {
    const kid = byId.get("kids-pack")!;
    expect(KIT_OF["kids-pack"]).toBe("go-bags");
    expect(KIT_OF["go-bag"]).toBe("go-bags");
    expect(kid.tags).toContain("children");
    expect(kid.spec).toMatch(/ID card, snacks, water and a comfort item/); // the plan's go-bag list: child ID card, snacks, water, comfort item
    expect(kid.spec).toContain(`older than ${SMALL_CHILD_MAX_AGE}`);
    expect(kid.spec).toMatch(/adult carries/);
    const solo = all(await plan(at({ ...SAMPLE_HOUSEHOLD, childrenAges: [] }) as Answers)).map((p) => p.item.id);
    expect(solo).not.toContain("kids-pack");
    const small = all(await plan(withAges([2, 4]))).map((p) => p.item.id);
    expect(small).not.toContain("kids-pack");
  });

  it("no household is offered a child's pack twice: the adult go-bag items never describe a child's pack, and a pack is one row", async () => {
    for (const id of ["go-bag", "go-bag-basic", "go-bag-kit", "go-bag-premium"]) {
      const it = byId.get(id);
      if (it) expect(`${it.name} ${it.spec}`.toLowerCase(), id).not.toMatch(/child|kid/);
    }
    for (const ages of [[7], [6, 9], [3, 8, 11], [4]]) {
      const r = all(await plan(withAges(ages)));
      expect(r.filter((p) => p.item.id === "kids-pack").length, JSON.stringify(ages)).toBeLessThanOrEqual(1);
      for (const p of r.filter((x) => x.item.group === "go-bag")) expect(`${p.item.name} ${p.item.spec}`.toLowerCase()).not.toMatch(/child|kid/);
    }
  });

  it("owning it removes it, and it is a plan quantity from lib/rules, not typed", async () => {
    const r = all(await plan({ ...withAges([7, 9]), ownedItems: ["kids-pack"] } as Answers)).map((p) => p.item.id);
    expect(r).not.toContain("kids-pack");
    expect(byId.get("kids-pack")!.qty).toBe("child_packs");
  });
});

describe("one lantern by default, a second is optional", () => {
  it("the constant is 1, and the backup lantern is an optional row that does not change the total or the list", async () => {
    expect(C.lights.lanternsPerHome).toBe(1);
    const r = await plan(SAMPLE_HOUSEHOLD as Answers);
    expect(all(r).find((p) => p.item.id === "lanterns")!.need).toBe(1);
    expect(all(r).some((p) => p.item.id === "lantern-backup")).toBe(false);
    const opt = r.computed.budget.optional!.find((p) => p.item.id === "lantern-backup")!;
    expect(opt.need).toBe(1);
    const without = await plan(SAMPLE_HOUSEHOLD as Answers, SEED_CATALOG.filter((i) => !i.optional));
    expect(r.computed.budget.totalMid).toBe(without.computed.budget.totalMid);
    expect(r.document.overview!.gear.map((g) => g.itemId)).toEqual(without.document.overview!.gear.map((g) => g.itemId));
    expect(r.document.overview!.optional!.map((g) => g.itemId)).toContain("lantern-backup");
  });
});

describe("the seismic gas valve is an extra precaution", () => {
  it("quake-zone houses keep the straps, anchors and wrench in the plan; the valve is optional and in no list, total or progress", async () => {
    const r = await plan(SEATTLE);
    const ids = all(r).map((p) => p.item.id);
    for (const id of ["quake-straps", "quake-anchors", "shutoff-wrench"]) expect(ids, id).toContain(id);
    expect(ids).not.toContain("seismic-gas-valve");
    expect(r.computed.budget.optional!.map((p) => p.item.id)).toContain("seismic-gas-valve");
    const without = await plan(SEATTLE, SEED_CATALOG.filter((i) => !i.optional));
    expect(r.computed.budget.totalMid).toBe(without.computed.budget.totalMid);
    expect(r.document.overview!.gear.map((g) => g.itemId)).not.toContain("seismic-gas-valve");
    const apt = await plan(at({ ...SEATTLE, homeType: "apartment", floors: 1 }) as Answers);
    expect(apt.computed.budget.optional!.map((p) => p.item.id)).not.toContain("seismic-gas-valve");
  });

  it("says installed by a licensed pro and to ask the insurer, and makes no claim about discounts", () => {
    const v = byId.get("seismic-gas-valve")!;
    expect(v.optional).toBe(true);
    expect(v.spec).toContain("Ask your insurer whether it affects your policy");
    expect(v.name).toMatch(/professionally installed/);
    expect(`${v.name} ${v.spec} ${v.notes}`).not.toMatch(/discount|save|cheaper|lower your (premium|rate)/i);
    expect(OPTIONAL_HEADING["quake-safety"]).toBe("Extra precautions (optional)");
  });

  it("an owned optional row shows as owned and never blocks anything", async () => {
    const r = await plan({ ...SEATTLE, ownedItems: ["lantern-backup", "seismic-gas-valve"] } as Answers);
    for (const id of ["lantern-backup", "seismic-gas-valve"]) {
      const p = r.computed.budget.optional!.find((x) => x.item.id === id)!;
      expect([p.qty, p.have]).toEqual([0, p.need]);
    }
  });
});

describe("a kit's counts and 'everything here' depend only on the required parts", () => {
  it("optional rows sort last in a card and never block 'you have everything here'", () => {
    const rows = [
      { itemId: "lantern-backup", optional: true },
      { itemId: "headlamps" },
      { itemId: "lanterns" },
    ];
    const g = groupByKit(rows, (r) => ["headlamps", "lanterns"].includes(r.itemId));
    expect(g).toHaveLength(1);
    expect(g[0].kind === "kit" && g[0].rows.map((r) => r.itemId)).toEqual(["headlamps", "lanterns", "lantern-backup"]);
    // required parts all owned, optional not: still "done", so it moves to the end of a longer list
    const more = groupByKit([...rows, { itemId: "radio" }], (r) => ["headlamps", "lanterns"].includes(r.itemId));
    expect(more.at(-1)).toMatchObject({ kind: "kit" });
  });
});

describe("the shop", () => {
  it("lists optional items in an Optional section at the end, and a card's 'Add the ones I need' leaves them out", () => {
    const need = NEEDS.find((n) => n.slug === "earthquake")!;
    const groups = buildShop(need, SEED_CATALOG, { level: "premium", demo: true, today: "2026-12-11", constants: C });
    expect(groups.at(-1)!.optional).toBe(true);
    expect(groups.at(-1)!.items.map((i) => i.id)).toContain("seismic-gas-valve");
    for (const g of groups.slice(0, -1)) expect(g.items.some((i) => i.optional)).toBe(false);
    const html = renderToStaticMarkup(createElement(ShopPage, { need, level: "premium", groups }));
    expect(html).toContain("Optional extras");
    expect(html).toContain("Ask your insurer whether it affects your policy");
    expect(html.indexOf("Optional extras")).toBeGreaterThan(html.indexOf("Safety and water first"));
    const src = require("node:fs").readFileSync("components/ShopList.tsx", "utf8") as string;
    expect(src).toMatch(/!have\.has\(i\.id\) && !i\.optional/); // the card button adds required parts only
  });
});

describe("PDF: optional rows are marked and never counted", () => {
  it("marks '(optional)', and the group's item count is the required parts", async () => {
    const { renderPlanPdf } = await import("@/lib/pdf/PlanPdf");
    const { pageTexts } = await import("./helpers/pdfText");
    const r = await plan(SEATTLE);
    const text = (await pageTexts(await renderPlanPdf(r.document, { full: true }))).join(" ").replace(/\s+/g, " ");
    expect(text).toMatch(/Automatic seismic gas shutoff valve \(professionally installed\) \(optional\)/);
    expect(text).toMatch(/Backup LED lantern \(optional\)/);
    expect(text).toContain("Earthquake home safety (3 items)");
    expect(text).toContain("Lights (2 items)");
  }, 120_000);
});
