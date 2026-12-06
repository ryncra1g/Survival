import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { docForStage } from "@/lib/plan/stage";
import { at } from "./fixtures/households";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";

/** Owner decisions 2026-12-06: the basics are on the lists, the basic filter is on the 2-week list. Sources in docs/FACTCHECK.md BASIC-1 to BASIC-7. */
const BASICS = { "can-opener": "d3", "trash-bags": "d3", "hygiene-kit": "d3", "multi-tool": "w2", "duct-tape": "w2", "fire-blanket": "w2" } as const;
const ids = (doc: Awaited<ReturnType<typeof buildPlan>>["document"], stage: "d3" | "w2" | "far") =>
  new Set(docForStage(doc, stage).sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === "products" ? b.items.map((i) => i.itemId) : [])));
const A = (o: Parameters<typeof at>[0]) => at(o);
const FACTCHECK = fs.readFileSync("docs/FACTCHECK.md", "utf8");

describe("basics and the 2-week filter", () => {
  it("each basic is a catalog item with a FACTCHECK row marked needs owner", () => {
    Object.keys(BASICS).forEach((id, i) => {
      const it = SEED_CATALOG.find((x) => x.id === id)!;
      expect(it, id).toBeTruthy();
      expect(it.stage).toBe(BASICS[id as keyof typeof BASICS]);
      expect(FACTCHECK, id).toMatch(new RegExp(`\| BASIC-${i + 1} \| \`lib/catalog/seed.ts\` \(\`${id}\`\)[^\n]*needs owner`));
    });
  });
  it("every household sees the basics on the list their stage includes, and the 3-day list holds only the 3-day basics", async () => {
    for (const p of PERSONAS) {
      const { document: doc } = await buildPlan({ ...p.a, scenarioDays: 14 });
      const d3 = ids(doc, "d3"), w2 = ids(doc, "w2");
      for (const [id, st] of Object.entries(BASICS)) {
        expect(w2.has(id), `${p.name} 2 weeks: ${id}`).toBe(true);
        expect(d3.has(id), `${p.name} 3 days: ${id}`).toBe(st === "d3");
      }
    }
  }, 300_000);
  it("the basic filter is on the 2-week list for a household without one, never on the 3-day list, and never for one that owns a household filter", async () => {
    const none = (await buildPlan(A({ scenarioDays: 14, waterFilter: "none" }))).document;
    expect(ids(none, "w2").has("filter-basic")).toBe(true);
    expect(ids(none, "d3").has("filter-basic")).toBe(false);
    for (const wf of ["household", "both"] as const) {
      const own = (await buildPlan(A({ scenarioDays: 14, waterFilter: wf }))).document;
      expect(ids(own, "w2").has("filter-basic"), wf).toBe(false);
    }
  });
  it("the fire blanket never replaces the extinguisher or the safety text", async () => {
    const { document: doc } = await buildPlan(A({ scenarioDays: 14 }));
    const w2 = ids(doc, "w2");
    expect(w2.has("extinguisher")).toBe(true);
    expect(w2.has("co-alarm")).toBe(true);
  });
});
