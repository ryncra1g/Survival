/**
 * Sentences the guides deliberately do not contain, because no official source states them. They are written to docs/FACTCHECK.md
 * under "Left out" by scripts/guide-factcheck.ts. Add one here when you drop a sentence for lack of a source.
 */
export const LEFT_OUT: { guide: string; text: string; why: string }[] = [
  { guide: "how-much-water-to-store", text: "How much water to count for each child, and for each size of dog or cat.", why: "The plan's per-child and per-pet figures are the owner's estimates; Ready.gov gives one figure per person. The guide shows adults only and says children and pets are counted separately." },
  { guide: "how-much-food-to-store", text: "The calories a day to plan for an adult or a child.", why: "The plan's figure is an engine constant with no FACTCHECK row and no official source that sets it. The guide talks about days and approaches instead, and says the plan shows the math." },
  { guide: "what-to-do-in-a-power-outage", text: "Candles are a fire risk, so use flashlights.", why: "The Ready.gov power-outage page says to keep flashlights but does not say this; no verified official page was found. The guide says to reach for a flashlight and does not mention candles." },
];
