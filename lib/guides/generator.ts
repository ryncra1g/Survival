import { BRAND } from "@/lib/brand";
import { APARTMENT_GENERATOR_RULE, CO_RULE, TRANSFER_RULE } from "@/lib/safety/required";
import { maintenanceFor } from "./maintenanceText";
import { HOWTO } from "./sources";
import { NOTE, P, UL, item, type Guide } from "./types";

const PO = "https://www.ready.gov/power-outages";
const CO = "https://www.cdc.gov/carbon-monoxide/about/index.html";
const alarms = maintenanceFor("alarms");
const gen = maintenanceFor("generator");

export const generatorGuide: Guide = {
  slug: "generator-and-carbon-monoxide-safety",
  file: "lib/guides/generator.ts",
  title: "Generator and carbon monoxide safety",
  description: `How to use a portable generator without risking carbon monoxide poisoning, shock or fire, and how to protect your household with alarms. From ${BRAND.name}.`,
  summary:
    "A portable power source can keep food cold and phones charged, and it needs a little care to use well. This guide covers where it goes, how to connect it, and how to protect your household. The key rules are the plan's required text.",
  sections: [
    {
      heading: "The most important rule",
      blocks: [NOTE("Carbon monoxide", CO_RULE, "GUIDE-GEN-1", `${CO} · ${PO}`)],
    },
    {
      heading: "Where to run a generator",
      blocks: [
        UL(
          item("Keep the generator and its fuel outdoors, at least 20 feet from windows, doors and attached garages.", "GUIDE-GEN-2", PO),
          item("Keep the generator dry and protected from rain or flooding. Touching a wet generator, or a device plugged into one, can cause an electric shock.", "GUIDE-GEN-3", PO),
          item("Let the generator cool before you refuel it. Fuel spilled on hot engine parts can ignite.", "GUIDE-GEN-4", PO),
        ),
      ],
    },
    {
      heading: "Connecting power",
      blocks: [
        P(TRANSFER_RULE, "GUIDE-GEN-5", `${PO} (extension cords; never plug a generator into an outlet). The transfer-switch and interlock wording is the plan's required text (lib/safety/required.ts: TRANSFER_RULE); the owner should confirm an electrical-safety source for it.`),
        P("Always connect the generator to appliances with heavy-duty extension cords.", "GUIDE-GEN-6", PO),
      ],
    },
    {
      heading: "If you live in an apartment",
      blocks: [P(APARTMENT_GENERATOR_RULE, "GUIDE-GEN-7", `${CO} · ${PO}. The apartment wording is the plan's required text (lib/safety/required.ts: APARTMENT_GENERATOR_RULE); the owner should confirm it.`)],
    },
    {
      heading: "Alarms and upkeep",
      blocks: [
        UL(
          item(`${alarms.when}: ${alarms.task}`, "MT-1"),
          item(`${gen.when}: ${gen.task}`, "MT-1"),
        ),
        P("Never use a gas stovetop or oven to heat your home.", "GUIDE-OUT-9", PO),
      ],
    },
  ],
  sources: [HOWTO.co, HOWTO.powerOutages, HOWTO.outageHealth],
  related: ["what-to-do-in-a-power-outage", "keeping-supplies-fresh", "how-much-water-to-store"],
  shop: "power-outage",
};
