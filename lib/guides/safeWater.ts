import { BRAND } from "@/lib/brand";
import { BLEACH_RULE } from "@/lib/safety/required";
import { HOWTO, READY_WATER } from "./sources";
import { NOTE, P, UL, item, type Guide } from "./types";

const CDCW = "https://www.cdc.gov/water-emergency/about/index.html";

export const safeWaterGuide: Guide = {
  slug: "making-water-safe-in-an-emergency",
  file: "lib/guides/safeWater.ts",
  title: "Making water safe to drink in an emergency",
  description: `How boiling, disinfecting and filtering each work when tap water cannot be trusted, and what they cannot fix. No dosages: follow the label. From ${BRAND.name}.`,
  summary:
    "When tap water cannot be trusted, stored water is your first choice. If you have to treat other water, there are a few methods, and each has limits. This guide explains them in plain terms and gives no amounts: the product label and official pages do.",
  sections: [
    {
      heading: "Start with stored water",
      blocks: [P("If a boil-water notice is issued, or tap water looks or smells wrong, use stored water first, and treat any other water before you drink it.", "GUIDE-SAFE-1", `${CDCW} · ${HOWTO.waterSafety.url}`)],
    },
    {
      heading: "Clear it, then treat it",
      blocks: [P(BLEACH_RULE, "WT-3")],
    },
    {
      heading: "What each method can and cannot do",
      blocks: [
        UL(
          item("Boiling kills germs, but it does not remove chemicals, fuel or toxins.", "GUIDE-SAFE-2", CDCW),
          item("Treatment tablets work only as their label says. Iodine and chlorine tablets don't reliably kill Cryptosporidium; chlorine dioxide can, when you follow the label.", "GUIDE-SAFE-3", CDCW),
          item("Filters help with cloudy water, but portable filters will not remove viruses, so disinfect after filtering.", "GUIDE-SAFE-4", CDCW),
          item("Your straw or bottle filter is for one person on the move: keep it in your go-bag.", "WT-1"),
        ),
      ],
    },
    {
      heading: "When water cannot be made safe",
      blocks: [NOTE("Chemicals and fuel", "Water with fuel or toxic chemicals in it can't be made safe by boiling or disinfecting. Use stored or bottled water, and contact your health department.", "WT-8")],
    },
    {
      heading: "Be ready before you need it",
      blocks: [P("Keep a backup method with your supplies, along with the label directions for it. The water storage guide covers how much to keep.")],
    },
  ],
  sources: [HOWTO.cdcWater, HOWTO.waterSafety, READY_WATER],
  related: ["how-much-water-to-store", "building-a-go-bag", "what-to-do-in-a-power-outage"],
  shop: "three-day-water",
};
