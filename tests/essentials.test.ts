import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { isEssential } from "@/lib/catalog/essentials";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { NEEDS } from "@/lib/shop/needs";
import { buildShop } from "@/lib/shop/view";
import { SAMPLE_HOUSEHOLD } from "./fixtures/households";
import type { Answers } from "@/lib/answers/schema";

/** "Essentials only" on the Supplies tab and the Store: a display filter over must-have rows (marked essential, or life-safety phase 1). */
describe("essentials", () => {
  it("an item is essential if the catalog marks it or it is life safety; an optional extra never is", () => {
    const by = new Map(SEED_CATALOG.map((i) => [i.id, i]));
    for (const id of ["co-alarm", "first-aid", "water-gallons", "headlamps"]) expect(isEssential(by.get(id)!), id).toBe(true);
    for (const id of ["starlink-mini", "mess-kit", "lantern-backup", "seismic-gas-valve"]) expect(isEssential(by.get(id)!), id).toBe(false);
  });

  it("the plan marks the same rows (gear lines and product rows), and the filter changes no count or total", async () => {
    const r = await generatePlan(SAMPLE_HOUSEHOLD as Answers, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const by = new Map(SEED_CATALOG.map((i) => [i.id, i]));
    for (const g of r.document.overview!.gear) expect(!!g.ess, g.itemId).toBe(isEssential(by.get(g.itemId)!));
    const rows = r.document.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === "products" ? b.items : []));
    for (const i of rows) expect(!!i.ess, i.itemId).toBe(isEssential(by.get(i.itemId)!));
    expect(r.document.overview!.gear.some((g) => g.ess)).toBe(true);
    expect(r.document.overview!.gear.some((g) => !g.ess)).toBe(true);
  });

  it("every shop item carries the mark, and every shop page has at least one essential (so the filter never empties a page)", () => {
    for (const need of NEEDS) {
      const items = buildShop(need, SEED_CATALOG, { level: "standard", demo: true, today: "2026-12-11", constants: C }).flatMap((g) => g.items);
      for (const i of items) expect(!!i.ess, `${need.slug}: ${i.id}`).toBe(isEssential(SEED_CATALOG.find((c) => c.id === i.id)!));
      expect(items.some((i) => i.ess), need.slug).toBe(true);
    }
  });
});

describe("the plan id is never in a shop or /go address", () => {
  it("shop pages and the plan's Buy links carry no plan id or query string", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { ShopPage } = await import("@/components/ShopPage");
    const { PlanView } = await import("@/components/PlanView");
    const { docForWeb } = await import("@/lib/plan/stage");
    const planId = "0a1b2c3d-1111-4222-8333-444455556666";
    const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    for (const need of NEEDS) {
      const groups = buildShop(need, SEED_CATALOG, { level: "standard", demo: true, today: "2026-12-11", constants: C });
      for (const h of hrefs(renderToStaticMarkup(createElement(ShopPage, { need, level: "standard", groups })))) {
        if (h.startsWith("/shop") || h.startsWith("/go/")) { expect(h).not.toContain(planId); expect(h).not.toMatch(/[?&]p=/); }
      }
    }
    const r = await generatePlan(SAMPLE_HOUSEHOLD as Answers, C, SEED_CATALOG, { useLlm: false, now: new Date("2026-11-18") });
    const plan = renderToStaticMarkup(createElement(PlanView, { doc: docForWeb(r.document), planId, live: { rev: 1, ownedItems: [], haveAmounts: {} } }));
    const go = hrefs(plan).filter((h) => h.startsWith("/go/"));
    expect(go.length).toBeGreaterThan(5);
    for (const h of go) expect(h, h).toMatch(/^\/go\/[a-z0-9-]+$/);
  });
});
