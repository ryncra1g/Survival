import { BRAND } from "@/lib/brand";
import { neighborSteps } from "@/lib/plan/neighborsSkills";
import { EXAMPLE_CP } from "./exampleCp";
import { HOWTO } from "./sources";
import { P, UL, item, type Guide } from "./types";

/** The plan's Neighbors wording (NB-1 to NB-5), read from its own code for a house; an apartment gets "on your floor or near your door". */
const step = (id: string) => {
  const s = neighborSteps(EXAMPLE_CP).find((x) => x.id === id);
  if (!s) throw new Error(`no neighbor step ${id}`);
  return s;
};
const ROW = { "nb-numbers": "NB-1", "nb-notice": "NB-2", "nb-checkin": "NB-3", "nb-meet": "NB-4", "nb-supplies": "NB-5" } as const;
const line = (id: keyof typeof ROW) => P(step(id).text, ROW[id]);

export const neighborsGuide: Guide = {
  slug: "talking-to-your-neighbors",
  file: "lib/guides/neighbors.ts",
  title: "Talking to your neighbors and sharing a check-in plan",
  description: `A simple, low-pressure way to swap numbers with neighbors and agree on a check-in before an outage, whether you live alone or with others. From ${BRAND.name}.`,
  summary:
    "Neighbors are often the closest help, and you may be theirs. You do not need a formal group or a long conversation: a few phone numbers, a simple way to check in and a place to meet are enough. This guide shows how to start.",
  sections: [
    {
      heading: "Start with phone numbers",
      blocks: [line("nb-numbers"), P(step("nb-numbers").why ?? "")],
    },
    {
      heading: "Think about who might want a check-in",
      blocks: [line("nb-notice")],
    },
    {
      heading: "Agree on a check-in",
      blocks: [line("nb-checkin"), line("nb-meet")],
    },
    {
      heading: "Tell one person where your supplies are",
      blocks: [line("nb-supplies")],
    },
    {
      heading: "Write it down",
      blocks: [
        P("Keep your neighbors' names, numbers and your check-in agreement on paper as well as in your phone, because a phone may run out of charge."),
        UL(item("Your plan includes a printable box for neighbor contacts, and a communications plan you can fill in and keep with your plan.")),
      ],
    },
  ],
  sources: [HOWTO.olderAdults, HOWTO.plan, HOWTO.powerOutages],
  related: ["what-to-do-in-a-power-outage", "when-you-must-leave", "planning-with-a-young-child"],
  shop: "power-outage",
};
