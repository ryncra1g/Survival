import { BRAND } from "@/lib/brand";
import { LABELS } from "@/lib/answers/schema";
import { KEEP_WATER_CLOSE } from "@/lib/plan/build";
import { n } from "@/lib/plan/format";
import { DEFAULT_CONSTANTS as C } from "@/lib/rules/constants";
import { maintenanceFor } from "./maintenanceText";
import { EXAMPLE_PEOPLE, fullLb, WATER_EXAMPLES } from "./examples";
import { HOWTO, READY_WATER } from "./sources";
import { P, UL, item, type Guide } from "./types";

const W = "https://www.ready.gov/water";
const days = (d: number) => LABELS.scenarioDays[d];
const [one, four] = WATER_EXAMPLES;
const people = (k: number) => (k === 1 ? "1 person" : `${k} people`);

export const waterGuide: Guide = {
  slug: "how-much-water-to-store",
  file: "lib/guides/water.ts",
  title: "How much water to store for an emergency",
  description: `How much drinking water a household needs, worked examples for one person and a household of ${EXAMPLE_PEOPLE.four}, and where and how to keep it. From ${BRAND.name}.`,
  summary:
    "Water is the supply that matters first, and the easiest to get wrong because it is heavy and bulky. This guide gives the planning figure, shows the arithmetic for a small and a larger household, and covers how to store water so it stays good.",
  sections: [
    {
      heading: "The planning figure",
      blocks: [
        P(`A common planning figure is ${n(C.water.adultGalPerDay)} gallon of water per person per day, for drinking and sanitation. Start with a supply for ${days(3)}, and build toward ${days(14)} if you have the room.`, "GUIDE-WATER-1", W),
        P("Needs vary with age, health, how active you are and the weather, so treat the figure as a starting point, not a limit.", "GUIDE-WATER-2", W),
      ],
    },
    {
      heading: "Worked examples",
      blocks: [
        P(`Multiply the people in your household by the daily figure, then by the days. The plan does the same arithmetic, and shows it, for your own household.`),
        {
          type: "table",
          caption: "Water to store (gallons)",
          columns: ["Household", "Per day", days(3), days(14)],
          rows: [one, four].map((e) => [people(e.people), n(e.perDay), n(e.threeDay), n(e.twoWeek)]),
          cite: { row: "GUIDE-WATER-3", src: W },
        },
        P("Children and pets are counted separately in your plan, and the plan rounds up to whole gallons."),
      ],
    },
    {
      heading: "Choosing containers",
      blocks: [
        P(`Water weighs about ${n(C.water.lbPerGallon)} pounds a gallon. A ${n(C.water.jugGallons)}-gallon jug weighs about ${n(fullLb(C.water.jugGallons))} pounds when full, which is too much for many people to lift.`, "GUIDE-WATER-4", `${W} · plan rule: lib/rules/constants.ts (water.lbPerGallon, jugGallons)`),
        P(`If anyone in your household has limited strength or mobility, choose containers that weigh no more than ${n(C.water.mobilityMaxLb)} pounds when full. ${n(C.water.liftableGallons)}-gallon jugs or cases are an easy fit.`, "GUIDE-WATER-7", `plan rule WT-11 (lib/rules/constants.ts water.mobilityMaxLb, liftableGallons); weight arithmetic only. No official source sets a lifting limit.`),
        P(KEEP_WATER_CLOSE, "WT-12"),
      ],
    },
    {
      heading: "Keeping it fresh",
      blocks: [
        UL(
          item("Commercially bottled water: keep it in the sealed original container, in a cool, dark place.", "GUIDE-WATER-5", W),
          item("If you fill your own containers, use food-grade water storage containers, and clean them well before you fill them.", "GUIDE-WATER-6", W),
          item(`Replace water you stored yourself ${maintenanceFor("rotate").when.toLowerCase()}.`, "GUIDE-WATER-8", W),
        ),
        P("Write the fill date on each container so you know when to rotate it."),
      ],
    },
    {
      heading: "If the tap water is not safe",
      blocks: [
        P("Stored water is your first choice. Another guide here covers what to do with water from other sources."),
        P("For water treatment, follow the product label and CDC/EPA guidance.", "SRC-3"),
      ],
    },
  ],
  sources: [READY_WATER, HOWTO.kit, HOWTO.waterSafety, HOWTO.cdcWater],
  related: ["making-water-safe-in-an-emergency", "how-much-food-to-store", "keeping-supplies-fresh"],
  shop: "three-day-water",
};
