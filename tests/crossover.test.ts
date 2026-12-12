import { describe, expect, it, vi } from "vitest";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { addItem, readList, removeItem, resetMemory } from "@/lib/shop/myList";
import { alsoHelps, covers, listWarnings, type ListEntry } from "@/lib/shop/crossover";
import { NEEDS, itemsForNeed } from "@/lib/shop/needs";
import { buildShop } from "@/lib/shop/view";

/** PR R: crossover in the shop. "Also helps with", My list warnings and "Covers" are all computed from the lists and the catalog. */
const byId = new Map(SEED_CATALOG.map((i) => [i.id, i]));
const entry = (id: string): ListEntry => ({ id, name: byId.get(id)!.name, group: byId.get(id)!.group, excludes: byId.get(id)!.excludes });

describe("Also helps with", () => {
  it("is exactly the other lists whose items include it (recomputed here from the lists), never the page you are on", () => {
    for (const need of NEEDS) {
      const groups = buildShop(need, SEED_CATALOG, { level: "premium", demo: true, today: "2026-12-11", constants: C });
      for (const g of groups) for (const i of g.items) {
        const expected = NEEDS.filter((n) => n.slug !== need.slug && itemsForNeed(n, SEED_CATALOG).some((x) => x.id === i.id)).map((n) => n.slug);
        expect(i.also.map((r) => r.slug), `${need.slug}: ${i.id}`).toEqual(expected);
        expect(i.also.some((r) => r.slug === need.slug)).toBe(false);
        expect(i.needs.map((r) => r.slug).sort(), i.id).toEqual([...expected, need.slug].sort());
      }
    }
  });

  it("the headlamps help with the power outage, go-bag, earthquake and wildfire lists", () => {
    const slugs = alsoHelps(byId.get("headlamps")!).map((r) => r.slug);
    for (const s of ["power-outage", "go-bag", "earthquake", "wildfire-and-smoke"]) expect(slugs).toContain(s);
    expect(alsoHelps(byId.get("headlamps")!, "go-bag").map((r) => r.slug)).not.toContain("go-bag");
  });
});

describe("My list warnings (never an automatic change)", () => {
  it("two picks from one slot: the plan's wording, with every pick named for a Remove button", () => {
    const w = listWarnings([entry("generator-small"), entry("generator-standby"), entry("radio")]);
    const d = w.find((x) => x.kind === "double")!;
    expect(d.kind === "double" && d.text).toBe("You have two generator picks. Most households need one.");
    expect(d.kind === "double" && d.ids).toEqual(["generator-small", "generator-standby"]);
  });

  it("an item that replaces another: '<item> already includes <item>', offering to remove the included one", () => {
    const w = listWarnings([entry("generator-standby"), entry("fuel-cans"), entry("radio")]);
    const inc = w.find((x) => x.kind === "includes")!;
    expect(inc.kind === "includes" && inc.text).toBe("Whole-home standby generator (professionally installed) already includes 5-gallon gas cans.");
    expect(inc.kind === "includes" && [inc.keep, inc.remove]).toEqual(["generator-standby", "fuel-cans"]);
  });

  it("one pick per slot and unrelated items give no warning", () => {
    expect(listWarnings([entry("generator-small"), entry("radio"), entry("water-jug"), entry("go-bag")])).toEqual([]);
  });

  it("the warning list never changes the list: nothing is removed unless Remove is used (storage blocked, in-page copy)", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    resetMemory();
    addItem("generator-small"); addItem("generator-standby");
    const before = readList();
    expect(listWarnings(before.map(entry)).length).toBeGreaterThan(0);
    expect(readList()).toEqual(before);
    removeItem("generator-small");
    expect(readList()).toEqual(["generator-standby"]);
    expect(listWarnings(readList().map(entry))).toEqual([]);
    vi.unstubAllGlobals();
  });
});

describe("Covers", () => {
  it("is the union of the lists the listed items are on, in the lists' own order", () => {
    const c = covers([byId.get("radio")!, byId.get("whistle")!]);
    expect(c.map((r) => r.slug)).toEqual(NEEDS.filter((n) => itemsForNeed(n, SEED_CATALOG).some((i) => i.id === "radio" || i.id === "whistle")).map((n) => n.slug));
    expect(covers([])).toEqual([]);
  });
});
