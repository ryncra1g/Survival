import { BRAND } from "@/lib/brand";
import { n } from "@/lib/plan/format";
import { DEFAULT_CONSTANTS as C, FOOD_COLD_LIMIT_F } from "@/lib/rules/constants";
import { HOWTO, READY_ALERTS } from "./sources";
import { P, UL, item, NOTE, type Guide } from "./types";

const PO = "https://www.ready.gov/power-outages";

export const outageGuide: Guide = {
  slug: "what-to-do-in-a-power-outage",
  file: "lib/guides/outage.ts",
  title: "What to do in a power outage",
  description: `Light, food safety and staying informed when the power goes out, and what to set up before it does. From ${BRAND.name}.`,
  summary:
    "Most outages are short and ordinary, and a few simple habits make them easy: keep light within reach, keep the fridge shut, and stay in touch with what is happening. This guide covers those habits and what to prepare ahead of time.",
  sections: [
    {
      heading: "Get ready ahead of time",
      blocks: [
        UL(
          item("List the things in your home that need electricity, and plan batteries or another power source for the ones you cannot do without.", "GUIDE-OUT-1", PO),
          item("Keep a flashlight for every household member, and a portable charger or power bank for phones.", "GUIDE-OUT-2", PO),
          item("Find out whether your home phone will work in an outage, and how long its battery backup lasts.", "GUIDE-OUT-3", PO),
        ),
      ],
    },
    {
      heading: "Light",
      blocks: [P("Reach for a flashlight or battery lantern. Keep spare batteries with them, and check them when you check your smoke alarms.", "GUIDE-OUT-4", "https://www.ready.gov/kit · " + PO)],
    },
    {
      heading: "Food safety",
      blocks: [
        P(`Keep the refrigerator and freezer doors closed. A refrigerator keeps food cold for about ${n(C.food.fridgeSafeHours)} hours. A full freezer keeps its temperature for about ${n(C.food.fullFreezerSafeHours)} hours, and a half-full one for about ${n(C.food.halfFreezerSafeHours)} hours.`, "GUIDE-OUT-5", `${PO} · https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage`),
        P(`A thermometer in the refrigerator tells you more than guessing. Throw out perishable food that has warmed to ${FOOD_COLD_LIMIT_F}°F or higher, or that has an unusual smell, color or texture. When in doubt, throw it out.`, "GUIDE-OUT-6", `${PO} · https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage`),
        P("Eat perishable food first, then freezer food, then pantry food. Use coolers with ice if the outage runs long.", "GUIDE-OUT-7", PO),
      ],
    },
    {
      heading: "Staying informed",
      blocks: [
        P("Keep phones charged and use a power bank when you can, so you can still receive alerts and reach people."),
        P("Sign up for local emergency alerts before you need them. Ready.gov explains the options, and your county emergency management office may run its own sign-up.", "GUIDE-OUT-8", "https://www.ready.gov/alerts"),
        P("Tell your utility about the outage, and check its website or social media for restoration updates."),
      ],
    },
    {
      heading: "Heat, cold and safety",
      blocks: [
        NOTE("Never heat your home with a stove or oven", "Never use a gas stovetop or oven to heat your home.", "GUIDE-OUT-9", PO),
        P("Turn off or unplug appliances and electronics. Power can return with a brief surge that damages them.", "GUIDE-OUT-10", PO),
        P("If you use a generator, read the generator and carbon monoxide safety guide first.", "GUIDE-OUT-12", "https://www.ready.gov/power-outages · https://www.cdc.gov/carbon-monoxide/about/index.html"),
        P("If anyone relies on a medical device that needs electricity, or on refrigerated medicine, talk to their medical provider about an outage plan.", "GUIDE-OUT-11", PO),
      ],
    },
  ],
  sources: [HOWTO.powerOutages, HOWTO.foodSafety, HOWTO.outageHealth, READY_ALERTS],
  related: ["generator-and-carbon-monoxide-safety", "how-much-food-to-store", "how-much-water-to-store"],
  shop: "power-outage",
};
