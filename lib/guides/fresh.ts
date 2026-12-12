import { BRAND } from "@/lib/brand";
import { maintenanceFor } from "./maintenanceText";
import { HOWTO, READY_FOOD } from "./sources";
import { P, type Guide } from "./types";

const ids = ["alarms", "generator", "rotate", "yearly", "review"] as const;

export const freshGuide: Guide = {
  slug: "keeping-supplies-fresh",
  file: "lib/guides/fresh.ts",
  title: "Keeping supplies fresh: rotation and a yearly routine",
  description: `A simple routine for rotating water and food, checking alarms and refreshing your go-bag, using the plan's own schedule. From ${BRAND.name}.`,
  summary:
    "Supplies only help if they are still good when you need them. The easiest way to keep them that way is to use them, replace them and check them on a regular schedule. This guide gives a simple routine, built on the same schedule as your plan.",
  sections: [
    {
      heading: "Use the oldest first",
      blocks: [
        P("Use your oldest food first, and add what is missing a little at a time on each grocery trip.", "GUIDE-FRESH-1", "https://www.ready.gov/low-and-no-cost · https://www.ready.gov/food. Same sentence as the plan's food section (lib/plan/build.ts)."),
        P("Write the date on water containers and on food you repackage, so you can see what is oldest at a glance.", "GUIDE-FRESH-2", "https://www.ready.gov/water (replace water that is not commercially bottled on a schedule; keep commercially bottled water sealed)."),
      ],
    },
    {
      heading: "A simple routine",
      blocks: [
        {
          type: "table",
          caption: "When to check what",
          columns: ["When", "What"],
          rows: ids.map((id) => [maintenanceFor(id).when, id === "generator" ? `If you have a generator: ${maintenanceFor(id).task.charAt(0).toLowerCase()}${maintenanceFor(id).task.slice(1)}` : maintenanceFor(id).task]),
          cite: { row: "MT-1" },
        },
        P("Your plan's maintenance page lists these for your own household, and can download a calendar file with the reminders."),
      ],
    },
    {
      heading: "Make it a habit",
      blocks: [P("Pick one or two dates a year that are easy to remember, and do the checks together. Update your plan whenever your household changes.", "GUIDE-FRESH-3", "https://www.ready.gov/plan (review and update your plan on a regular schedule). Plan rule MT-1 for the interval.")],
    },
    {
      heading: "Do not forget the paperwork",
      blocks: [P("Keep copies of important documents current, and replace anything that has expired.", "GUIDE-FRESH-4", "https://www.ready.gov/kit (copies of important documents; replace expired items).")],
    },
  ],
  sources: [READY_FOOD, HOWTO.kit, HOWTO.plan, HOWTO.foodSafety],
  related: ["how-much-water-to-store", "how-much-food-to-store", "building-a-go-bag"],
  shop: "food-storage",
};
