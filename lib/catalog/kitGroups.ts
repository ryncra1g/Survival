import { KIT_OF, kitOf, type Kit } from "./kits";

/** A list of rows with the parts of one kit gathered into a single group (at the place its first part had). */
export type Grouped<T> = ({ kind: "row"; row: T } | { kind: "kit"; kit: Kit & { id: string }; rows: T[] })[];

/**
 * Gathers rows that belong to the same kit into one group, keeping the order of the list. A kit with only one row in this list
 * is shown as a plain row (nothing to group). `owned(row)` marks rows the household has: a group whose parts are all owned moves
 * to the end of the list, like other owned items.
 */
export function groupByKit<T extends { itemId: string; optional?: boolean }>(rows: readonly T[], owned: (row: T) => boolean = () => false): Grouped<T> {
  const members = new Map<string, T[]>();
  for (const r of rows) {
    const k = kitOf(r.itemId);
    if (k) members.set(k.id, [...(members.get(k.id) ?? []), r]);
  }
  const out: Grouped<T> = [];
  const placed = new Set<string>();
  for (const r of rows) {
    const k = kitOf(r.itemId);
    if (!k || (members.get(k.id)?.length ?? 0) < 2) out.push({ kind: "row", row: r });
    else if (!placed.has(k.id)) {
      placed.add(k.id);
      // The main part first, then the others in the order the kit lists them (not the order the list happened to rank them).
      const order = Object.keys(KIT_OF);
      out.push({ kind: "kit", kit: k, rows: [...members.get(k.id)!].sort((a, b) => Number(!!a.optional) - Number(!!b.optional) || order.indexOf(a.itemId) - order.indexOf(b.itemId)) });
    }
  }
  // A kit is done when its required parts are owned; an optional part never blocks that.
  const done = (g: Grouped<T>[number]) => (g.kind === "kit" ? g.rows.filter((r) => !r.optional).every(owned) : owned(g.row));
  return [...out.filter((g) => !done(g)), ...out.filter(done)];
}
