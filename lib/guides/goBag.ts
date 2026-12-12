import { BRAND } from "@/lib/brand";
import { LEAVE_TEXT } from "@/lib/plan/leaveText";
import { maintenanceFor } from "./maintenanceText";
import { HOWTO, RED_CROSS_KIT } from "./sources";
import { P, UL, item, type Guide } from "./types";

const K = "https://www.ready.gov/kit";
const rotate = maintenanceFor("rotate");

export const goBagGuide: Guide = {
  slug: "building-a-go-bag",
  file: "lib/guides/goBag.ts",
  title: "Building a go-bag",
  description: `What to put in a go-bag for each person in your household, and how to keep it ready. From ${BRAND.name}.`,
  summary:
    "A go-bag is a small, packed bag you can pick up and carry if you have to leave home. One person or several, each gets their own. This guide lists what to include, how to handle documents, and how to keep the bag current.",
  sections: [
    {
      heading: "The basics",
      blocks: [
        P("Give each person their own bag, and keep it light enough to carry. Put it in a place everyone in your household knows.", "GUIDE-BAG-1", K),
        UL(
          item("Water and ready-to-eat food for the trip, and a manual can opener if the food needs one.", "GUIDE-BAG-2", K),
          item("A flashlight, a battery-powered or hand-crank radio, and spare batteries.", "GUIDE-BAG-3", K),
          item("A first aid kit and a whistle to signal for help.", "GUIDE-BAG-4", K),
          item("A dust mask, moist towelettes, garbage bags and plastic ties for personal sanitation.", "GUIDE-BAG-5", K),
          item("A wrench or pliers to turn off utilities, and local maps.", "GUIDE-BAG-6", K),
          item("Your phone, a charger and a backup battery.", "GUIDE-BAG-7", K),
        ),
      ],
    },
    {
      heading: "Clothes and personal items",
      blocks: [P(LEAVE_TEXT.perPerson, "LEAVE-2")],
    },
    {
      heading: "Documents and medicines",
      blocks: [
        P(LEAVE_TEXT.docs, "LEAVE-3"),
        P("Keep some cash with your documents, because card readers and machines may not work.", "GUIDE-BAG-8", `${K} · ${RED_CROSS_KIT.url}`),
      ],
    },
    {
      heading: "For the car",
      blocks: [P(LEAVE_TEXT.car, "LEAVE-1")],
    },
    {
      heading: "Keep it current",
      blocks: [P(`Check each go-bag ${rotate.when.toLowerCase()}: replace food and water, and change clothes for the season.`, "GUIDE-BAG-9", `${K} · plan rule MT-1 (lib/plan/maintenance.ts: the rotate interval). Ready.gov: check and replace items in your kit.`)],
    },
  ],
  sources: [HOWTO.kit, RED_CROSS_KIT, HOWTO.evacuation],
  related: ["when-you-must-leave", "planning-with-a-young-child", "keeping-supplies-fresh"],
  shop: "go-bag",
};
