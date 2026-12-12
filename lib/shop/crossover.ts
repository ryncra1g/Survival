import { expandLegacy } from "@/lib/catalog/kits";
import type { CatalogItem } from "@/lib/catalog/types";
import { NEEDS, needPath, type Need } from "./needs";

/** The shop lists that include an item, computed from the needs themselves (never typed per item). */
export interface NeedRef {
  slug: string;
  title: string;
}

export const needIncludes = (need: Need, it: Pick<CatalogItem, "id" | "group" | "tags">): boolean =>
  need.ids.flatMap(expandLegacy).includes(it.id) || (it.group !== undefined && need.groups.includes(it.group)) || it.tags.some((t) => !t.startsWith("!") && need.tags.includes(t));

/** Every other list an item is on: "Also helps with: …". `except` is the list the visitor is on. */
export function alsoHelps(it: Pick<CatalogItem, "id" | "group" | "tags">, except?: string, needs: readonly Need[] = NEEDS): NeedRef[] {
  return needs.filter((n) => n.slug !== except && needIncludes(n, it)).map((n) => ({ slug: n.slug, title: n.title }));
}

/** The lists that cover at least one of these items, in the order the lists are defined. */
export function covers(items: readonly Pick<CatalogItem, "id" | "group" | "tags">[], needs: readonly Need[] = NEEDS): NeedRef[] {
  return needs.filter((n) => items.some((it) => needIncludes(n, it))).map((n) => ({ slug: n.slug, title: n.title }));
}

export const needHref = needPath;

/** What My list needs to know about an item to warn about doubles (all plain data, sent from the server). */
export interface ListEntry {
  id: string;
  name: string;
  group?: string;
  excludes?: string[];
}

/** A short name for each gear slot, for the "two picks" line. */
export const SLOT_LABEL: Record<string, string> = {
  water: "water container",
  generator: "generator",
  "battery-apt": "power station",
  "battery-house": "power station",
  filter: "water filter",
  "two-way": "radio",
  "go-bag": "go-bag",
  shelter: "shelter",
  "vehicle-kit": "vehicle kit",
  food: "food",
  window: "window protection",
};

export type ListWarning =
  | { kind: "double"; slot: string; text: string; ids: string[] }
  | { kind: "includes"; text: string; keep: string; remove: string };

/**
 * Gentle warnings about a list, never an automatic change: two picks from one slot (two levels of the same thing; most households
` * need one), and an item that already includes another (what it replaces, the same \`excludes\` the plan uses).
 */
export function listWarnings(entries: readonly ListEntry[]): ListWarning[] {
  const out: ListWarning[] = [];
  const bySlot = new Map<string, ListEntry[]>();
  for (const e of entries) if (e.group) bySlot.set(e.group, [...(bySlot.get(e.group) ?? []), e]);
  for (const [group, list] of bySlot) {
    if (list.length < 2) continue;
    const slot = SLOT_LABEL[group] ?? group;
    out.push({ kind: "double", slot, text: `You have two ${slot} picks. Most households need one.`, ids: list.map((e) => e.id) });
  }
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const a of entries) for (const id of a.excludes ?? []) {
    const b = byId.get(id);
    if (b) out.push({ kind: "includes", text: `${a.name} already includes ${b.name}.`, keep: a.id, remove: b.id });
  }
  return out;
}
