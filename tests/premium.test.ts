import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { REVIEW_DUE_DAYS, reviewState } from "@/lib/catalog/health";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { lintText } from "@/lib/safety/linter";
import { lookupZip, atLeast } from "@/lib/zip/profile";
import type { Answers } from "@/lib/answers/schema";
import { PERSONAS } from "./fixtures/personas";
import { SAMPLE_HOUSEHOLD, at } from "./fixtures/households";

/** PR O: premium and professionally installed items (docs/PATHWAYS.md, "PR O"). */
const NOW = new Date("2026-11-18");
const plan = (a: Answers) => generatePlan(a, C, SEED_CATALOG, { useLlm: false, now: NOW });
type Plan = Awaited<ReturnType<typeof plan>>;
const offered = (r: Plan, id: string) => [...r.computed.budget.picks, ...r.computed.budget.deferred, ...(r.computed.budget.optional ?? []).filter((p) => p.qty > 0)].some((p) => p.item.id === id);
const ids = ["starlink-mini", "mesh-radios", "battery-whole-home", "seismic-gas-valve", "leak-shutoff-valve", "ups-router"] as const;
const item = (id: string) => SEED_CATALOG.find((i) => i.id === id)!;

const SEATTLE_BIG = at({ ...SAMPLE_HOUSEHOLD, zip: "98115", homeType: "house", scenarioDays: 90, budget: "5000_plus", backupPower: "none", vehicleFuels: ["gas"] }) as Answers;
const households: [string, Answers][] = [...PERSONAS.map((p) => [p.name, p.a] as [string, Answers]), ["Seattle, big budget, no backup", SEATTLE_BIG]];

describe("premium and installed items (PR O)", () => {
  it("each item exists, is a standalone item (no slot, so no new slot and no non-product slot levels), and is left due for review rather than marked reviewed today", () => {
    const today = "2026-12-11";
    for (const id of ids) {
      const it = item(id);
      expect(it, id).toBeTruthy();
      expect(it.group, `${id} is standalone`).toBeUndefined();
      expect(reviewState(it, today, C.catalog.staleAfterDays), id).toBe("due"); // over 90 days, not yet hidden
      expect(it.reviewedAt <= "2026-09-12", id).toBe(true);
      expect(it.affiliateUrl, id).toBeNull();
    }
    expect(REVIEW_DUE_DAYS).toBe(90);
  });

  it("the jump starter with a power bank is a spec check on the two kits that already have a jump starter, not a new item", () => {
    // The jump starter with a power bank is its own single-product item now (PR S), shared by the standard and premium vehicle kits.
    expect(item("vehicle-jump-starter").spec).toMatch(/built-in USB power bank/);
    for (const kit of ["vehicle-triangles", "traction-boards"]) expect(item(kit).excludes ?? [], kit).not.toContain("vehicle-jump-starter");
    expect(SEED_CATALOG.filter((i) => /jump/i.test(i.id + i.name)).map((i) => i.id)).toEqual(["vehicle-jump-starter"]);
  });

  it("the installed items say who installs them, and the home-owner items carry the renter wording", () => {
    for (const id of ["seismic-gas-valve", "leak-shutoff-valve"]) expect(item(id).spec, id).toContain("If you own your home (renters: ask your landlord)");
    for (const id of ["battery-whole-home", "seismic-gas-valve", "leak-shutoff-valve"]) expect(item(id).spec, id).toMatch(/licensed (electrician|plumber)/);
    expect(item("battery-whole-home").name).toMatch(/professionally installed/);
    expect(item("seismic-gas-valve").spec).toContain("Only the utility turns gas back on");
  });

  it("no offline AI devices or survival-library devices, no plug-in balcony solar", () => {
    const text = SEED_CATALOG.map((i) => `${i.id} ${i.name} ${i.spec} ${i.models.join(" ")}`).join("\n");
    expect(text).not.toMatch(/iron ark|doom box|prepperdisk|r\.e\.a\.d\.i|project nomad|the ark|prepper ai|offline ai|balcony/i);
  });

  it("every spec and note passes the safety linter", () => {
    for (const id of ids) expect(lintText(`${item(id).name}. ${item(id).spec}. ${item(id).notes}`), id).toEqual([]);
  });

  it("whole-home battery: houses only, never with a generator the household owns or is recommended, never with the standby generator", async () => {
    for (const [name, a] of households) {
      const r = await plan(a);
      if (!offered(r, "battery-whole-home")) continue;
      expect(a.homeType, name).not.toBe("apartment");
      expect(["portable_generator", "standby_generator"], name).not.toContain(a.backupPower);
      expect(offered(r, "generator-standby"), name).toBe(false);
      for (const g of ["generator-small", "generator-dual"]) expect(offered(r, g), `${name} ${g}`).toBe(false);
      expect(r.computed.budget.picks.some((p) => p.item.group === "generator"), name).toBe(false);
    }
  });

  it("whole-home battery is not gated on solar: a household that owns solar can be offered it", async () => {
    expect(item("battery-whole-home").tags).not.toContain("!owns_solar");
    expect(item("battery-whole-home").tags).toContain("!owns_generator");
    expect(item("battery-whole-home").tags).toContain("!owns_standby");
  });

  it("seismic valve: only earthquake-risk ZIPs and houses or townhouses", async () => {
    for (const [name, a] of households) {
      const r = await plan(a);
      if (!offered(r, "seismic-gas-valve")) continue;
      expect(a.homeType, name).not.toBe("apartment");
      expect(atLeast(lookupZip(a.zip).earthquake, "moderate"), name).toBe(true);
    }
    const seattle = await plan(SEATTLE_BIG);
    expect(offered(seattle, "seismic-gas-valve")).toBe(true);
    const apt = await plan(at({ ...SEATTLE_BIG, homeType: "apartment", floors: 1 }) as Answers);
    expect(offered(apt, "seismic-gas-valve")).toBe(false);
  });

  it("leak valve: houses and townhouses only", async () => {
    for (const [name, a] of households) {
      const r = await plan(a);
      if (offered(r, "leak-shutoff-valve")) expect(a.homeType, name).not.toBe("apartment");
    }
  });

  it("Starlink and mesh radios are premium (tier 3 and up): never offered to a tight budget", async () => {
    for (const id of ["starlink-mini", "mesh-radios"]) expect(item(id).tier, id).toBeGreaterThanOrEqual(3);
    const tight = await plan(at({ ...SEATTLE_BIG, budget: "under_500" }) as Answers);
    for (const id of ["starlink-mini", "mesh-radios", "battery-whole-home"]) expect(offered(tight, id), id).toBe(false);
    const big = await plan(SEATTLE_BIG);
    expect(offered(big, "starlink-mini")).toBe(true);
    expect(offered(big, "mesh-radios")).toBe(true);
  });

  it("the plan never sells what the household already has: ticking 'I have this' removes each item", async () => {
    for (const id of ids) {
      const base = await plan(SEATTLE_BIG);
      if (!offered(base, id)) continue;
      const after = await plan({ ...SEATTLE_BIG, ownedItems: [id] } as Answers);
      expect(offered(after, id), id).toBe(false);
    }
  });

  it("the Neighbors section stays free of gear to buy (the mesh radios link from it comes with the shop, PR Q)", async () => {
    const big = await plan(SEATTLE_BIG);
    const neighbors = big.document.sections.find((s) => s.id === "neighbors");
    expect(JSON.stringify(neighbors ?? {})).not.toContain("mesh-radios");
  });
});
