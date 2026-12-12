import { BRAND } from "@/lib/brand";
import { LABELS } from "@/lib/answers/schema";
import { READY_DAYS } from "@/lib/rules/engine";
import { HOWTO, READY_FOOD } from "./sources";
import { P, UL, item, type Guide } from "./types";

const F = "https://www.ready.gov/food";
const days = (d: number) => LABELS.scenarioDays[d];

export const foodGuide: Guide = {
  slug: "how-much-food-to-store",
  file: "lib/guides/food.ts",
  title: "How much food to store, and how to choose",
  description: `How much emergency food to keep, and how to pick between bulk staples, ready-to-eat food and ration or freeze-dried kits. From ${BRAND.name}.`,
  summary:
    "Emergency food is easier to plan once you stop counting cans and start thinking in days. This guide explains how much to aim for, the three common ways to build a supply, and how to choose the mix that fits your home, your kitchen and your budget.",
  sections: [
    {
      heading: "How much to aim for",
      blocks: [
        P(`Ready.gov suggests at least a several-day supply of non-perishable food that you will actually eat. Start with ${days(3)}, then build toward ${days(14)} as your budget and space allow.`, "GUIDE-FOOD-1", F),
        P("Your plan counts food in calories for each person, shows the math, and turns the total into a list. You do not have to work out the figures yourself."),
        P("Adjust for any allergies or diets in your household.", "FD-5"),
      ],
    },
    {
      heading: "Three ways to build a supply",
      blocks: [
        {
          type: "table",
          caption: "Compare food options",
          columns: ["", "Bulk staples", "Ready-to-eat", "Ration & freeze-dried kits"],
          rows: [
            ["Preparation", "Cook: simmer rice, beans and oats", "Open and eat; heat if you can", "Add hot water to freeze-dried meals; ration bars are ready"],
            ["Water and fuel", "Water and fuel to cook", "Little or none", "Hot water for freeze-dried meals"],
            ["Space", "Buckets: compact for the calories", "Most space for the calories", "Compact"],
            ["Shelf life", "Long when sealed; rotate into meals", "Check the dates; rotate into meals", "Longest; check the label"],
          ],
          cite: { row: "FD-6" },
        },
        P("Bulk staples are the cheapest way to cover many days, but you need room to store them and a way to cook. Ready-to-eat food is the simplest: canned meals, soups and pouches that need little or no cooking. Kits are the most compact, and the most expensive for the calories."),
      ],
    },
    {
      heading: "How to choose",
      blocks: [
        UL(
          item(`With little storage space, or no way to cook without grid power, lean on ready-to-eat food. With room and a way to cook, ready-to-eat food can cover the first ${READY_DAYS} days and bulk staples the rest. This is how the plan sets its default mix.`, "GUIDE-FOOD-2", "Plan rule FD-1 (lib/rules/engine.ts: defaultFoodMix, READY_DAYS), following Ready.gov food: non-perishable food that needs little preparation first. The owner's rule; no official source sets the split."),
          item("Ration bars are for go-bags and the first days, not your whole supply.", "FD-3"),
          item("Freeze-dried meals need hot water: count it in your water and cooking fuel.", "FD-4"),
          item("Store dry staples (rice, beans, oats, pasta, powdered milk) in sealed food-grade buckets or mylar, cool and dry. Canned goods, oil and peanut butter stay in their own containers.", "GUIDE-FOOD-3", `${F} · https://www.fcs.uga.edu/extension/preparing-an-emergency-food-supply-long-term-food-storage`),
          item("Include comfort foods, spices, and a manual can opener.", "GUIDE-FOOD-4", F),
        ),
      ],
    },
    {
      heading: "If supplies run low",
      blocks: [P("If supplies run low and activity is reduced, healthy adults can eat about half their usual amount for a while. Don't ration for children or pregnant women.", "FOOD-1")],
    },
    {
      heading: "Keeping it fresh",
      blocks: [P("Eat what you store. Rotate older food into everyday meals and replace it as you go, so nothing expires unused. The guide on keeping supplies fresh has a simple routine.")],
    },
  ],
  sources: [READY_FOOD, HOWTO.foodSafety, HOWTO.lowCost, HOWTO.kit],
  related: ["what-to-do-in-a-power-outage", "keeping-supplies-fresh", "how-much-water-to-store"],
  shop: "food-storage",
};
