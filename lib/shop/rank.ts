/**
 * The shop's order: safety first (the catalog's phase: 1 life safety, 2 power and food, 3 comfort), then the plan's own priority
 * order within the phase, then the item id so the order never depends on how the catalog was loaded.
 *
 * This file must stay blind to money. It takes only `phase`, `priority` and `id`, and never imports anything about prices,
 * affiliate links or commissions: tests/shop.test.ts fails if this source mentions any of them, and if the order changes when
 * prices or links are shuffled.
 */
export interface Rankable {
  id: string;
  phase: number;
  priority: number;
}

export function rankItems<T extends Rankable>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.phase - b.phase || a.priority - b.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
