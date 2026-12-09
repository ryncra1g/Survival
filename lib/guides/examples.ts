import { DEFAULT_ANSWERS, type Answers } from "@/lib/answers/schema";
import { computeWater } from "@/lib/rules/engine";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";

/**
 * Worked examples for the guides, computed by the rules engine with the default constants, never typed.
 * tests/guides.test.ts allows these numbers (and only these, besides the constants) on guide pages.
 */
const household = (adults: number, scenarioDays: Answers["scenarioDays"]): Answers => ({ ...DEFAULT_ANSWERS, zip: "11746", adults, childrenAges: [], pets: [], elderlyOrMobility: false, scenarioDays });

export const EXAMPLE_PEOPLE = { one: 1, four: 4 } as const;
const C = DEFAULT_CONSTANTS;

export interface WaterExample { people: number; perDay: number; threeDay: number; twoWeek: number }
const waterFor = (people: number): WaterExample => ({
  people,
  perDay: computeWater(household(people, 3), C).dailyGal,
  threeDay: computeWater(household(people, 3), C).storedGal,
  twoWeek: computeWater(household(people, 14), C).storedGal,
});
export const WATER_EXAMPLES: WaterExample[] = [waterFor(EXAMPLE_PEOPLE.one), waterFor(EXAMPLE_PEOPLE.four)];

/** Whole pounds a full jug weighs: the plan's own rounding for "heavy when full" (WT-13). */
export const fullLb = (gallons: number) => Math.ceil(gallons * C.water.lbPerGallon);
