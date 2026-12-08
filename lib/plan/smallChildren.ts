import { SMALL_CHILD_MAX_AGE } from "@/lib/rules/constants";
import { HOWTO, type OfficialLink } from "@/lib/zip/resources";

/**
 * Leaving on foot with a small child. Text only: no gear, no quantities, no questions of their own. It reads the children's
 * ages already collected and applies to a household with a child at or under SMALL_CHILD_MAX_AGE (lib/rules/constants.ts).
 * Sources and the lines that were cut for lack of one: docs/FACTCHECK.md rows KID-1 to KID-6.
 */

export const hasSmallChild = (ages: readonly number[]) => ages.some((x) => x <= SMALL_CHILD_MAX_AGE);

export const SMALL_CHILD_TEXT = {
  travel: "If you would leave on foot with a young child, decide now how your child would travel and who would carry what.",
  bag: "If you will be carrying a child, keep your own go-bag light enough to carry as well.",
  earlyIf: "Getting out on foot with a young child",
  earlyThen: "Plan for it to take extra time, and leave early, before an order if you can.",
  ride: "With a young child, decide now how your child would travel if you had to walk, and keep your own go-bag light enough to carry as well. Children need a car seat, booster or seat belt that fits their age and size on every trip, so ask whoever gives you a ride now whether they have one.",
  carry: "Carrying and moving kids: when you practice the walk to your meeting place, try it with your youngest child carried, and see what works.",
} as const;

export interface SmallChildStep { id: string; text: string; link: OfficialLink }

/** Steps for "When you must leave" (both branches). */
export function leaveWithSmallChildSteps(ages: readonly number[]): SmallChildStep[] {
  if (!hasSmallChild(ages)) return [];
  return [
    { id: "evac-kid-travel", text: SMALL_CHILD_TEXT.travel, link: HOWTO.evacuation },
    { id: "evac-kid-bag", text: SMALL_CHILD_TEXT.bag, link: HOWTO.kit },
  ];
}

/** The extra "leave now" row. */
export const smallChildLeaveRow = (ages: readonly number[]) =>
  hasSmallChild(ages) ? [{ if: SMALL_CHILD_TEXT.earlyIf, then: SMALL_CHILD_TEXT.earlyThen }] : [];

/** Added to the "No car: plan your ride now" box. */
export const smallChildRideText = (ages: readonly number[]) => (hasSmallChild(ages) ? ` ${SMALL_CHILD_TEXT.ride}` : "");

/** The Kids & morale step. */
export const smallChildCarryStep = (ages: readonly number[]): SmallChildStep[] =>
  hasSmallChild(ages) ? [{ id: "kids-carry", text: SMALL_CHILD_TEXT.carry, link: HOWTO.plan }] : [];
