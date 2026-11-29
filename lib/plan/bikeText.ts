/**
 * The wording of the optional "Getting around" card (a bike), PR 4. One source: lib/plan/build.ts uses it and
 * tests/vehicles.test.ts checks every line has a FACTCHECK row (BIKE-1 to BIKE-5, all "needs owner fact-check").
 */
export const BIKE_TEXT = {
  scope: "A bike is good for short trips, like reaching a neighbor, a pharmacy or a pickup point when roads are blocked. It isn't your evacuation plan, and official evacuation orders override this plan.",
  kit: "Keep a patch kit, a spare tube and a hand pump with your bike, and a front and rear light and a lock. Charge or replace the light batteries before a storm.",
  water: "Carry water and your phone. Don't ride in a storm, or when it is dangerously hot or cold.",
  hazards: "Stay off flooded streets and away from downed power lines and fallen trees. Never ride through moving water: turn around.",
  tell: "Tell someone where you're going and when you expect to be back.",
} as const;
