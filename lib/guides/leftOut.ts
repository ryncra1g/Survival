/**
 * Sentences the guides deliberately do not contain, because no official source states them. They are written to docs/FACTCHECK.md
 * under "Left out" by scripts/guide-factcheck.ts. Add one here when you drop a sentence for lack of a source.
 */
export const LEFT_OUT: { guide: string; text: string; why: string }[] = [
  { guide: "how-much-water-to-store", text: "How much water to count for each child, and for each size of dog or cat.", why: "The plan's per-child and per-pet figures are the owner's estimates; Ready.gov gives one figure per person. The guide shows adults only and says children and pets are counted separately." },
  { guide: "how-much-food-to-store", text: "The calories a day to plan for an adult or a child.", why: "The plan's figure is an engine constant with no FACTCHECK row and no official source that sets it. The guide talks about days and approaches instead, and says the plan shows the math." },
  { guide: "what-to-do-in-a-power-outage", text: "Candles are a fire risk, so use flashlights.", why: "The Ready.gov power-outage page says to keep flashlights but does not say this; no verified official page was found. The guide says to reach for a flashlight and does not mention candles." },
  { guide: "generator-and-carbon-monoxide-safety", text: "The indoor-use propane heater requirements (an oxygen depletion sensor, a tip-over shutoff and clearance from things that burn).", why: "The plan inserts this required text for households with such a heater (lib/safety/required.ts: INDOOR_HEATER_RULE), but no verified official page was found to cite for the specifics, so the guide leaves it out and says only never to heat with a stove or oven." },
  { guide: "when-you-must-leave", text: "Leaving early, before an order, gives you more choice of roads and places to stay.", why: "The plan says to leave early for families with young children (KID-3, American Academy of Pediatrics), but no official evacuation page was verified for the general claim." },
  { guide: "when-you-must-leave", text: "Return home only when officials say it is safe.", why: "Believed to be official guidance, but not verified on a page opened for this work." },
];
