/**
 * The wording of the gap fixes approved on 2026-11-29 (docs/FACTCHECK.md GAP-1 to GAP-6, all "needs owner fact-check").
 * One source: lib/plan/build.ts uses it and tests/gaps.test.ts checks every line has a FACTCHECK row.
 */
export const GAP_TEXT = {
  petCarrier: "No car? A carrier, or a leash and harness, for each pet, kept by the door, is how your pet travels.",
  petRide: "Tell whoever is giving you a ride that you're bringing a pet, before you need the ride.",
  petTransit: "Check your transit system's rules for pets now, so you know what you would need (a carrier, for example).",
  building: "Tell building management that someone in your home relies on powered medical equipment, and ask what the building does for residents when the power is out.",
  elevators: "Plan for elevators being out: decide how you would leave your building and get back in, and who could help you on the stairs.",
  support: "Set up your personal support network: a neighbor or building contact who will check on you, who knows where your supplies are and what help you need.",
  paratransit: "Ask your local transit provider and your emergency management office about accessible transportation (paratransit) for evacuation, and whether you need to sign up ahead of time.",
  formula: "Infant formula: choose ready-to-feed formula when you can. It needs no mixing and no water.",
  kitBin: "Keep formula, bottles, diapers and wipes together in one labeled bin or bag next to your water, so you can find it fast and grab it if you leave.",
} as const;
