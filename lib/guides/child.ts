import { BRAND } from "@/lib/brand";
import { SMALL_CHILD_MAX_AGE } from "@/lib/rules/constants";
import { LEAVE_TEXT } from "@/lib/plan/leaveText";
import { SMALL_CHILD_TEXT } from "@/lib/plan/smallChildren";
import { HOWTO } from "./sources";
import { P, UL, item, type Guide } from "./types";

export const childGuide: Guide = {
  slug: "planning-with-a-young-child",
  file: "lib/guides/child.ts",
  title: "Planning an emergency with a young child",
  description: `Practical planning for leaving home, getting a ride and carrying a child, for households with a child ${SMALL_CHILD_MAX_AGE} or younger. From ${BRAND.name}.`,
  summary:
    "A young child changes how you would leave home: how they travel, who carries what, and how long everything takes. A few decisions made ahead of time make that much easier. This guide is for any household with a young child, and it uses the same wording as your plan.",
  sections: [
    {
      heading: "Who this is for",
      blocks: [P(`The plan treats a child age ${SMALL_CHILD_MAX_AGE} or younger as a small child when it plans a trip on foot.`, "GUIDE-KID-1", "Owner decision 2026-12-08 (lib/rules/constants.ts: SMALL_CHILD_MAX_AGE; see FACTCHECK KID-1 to KID-6). A planning definition, not an official figure.")],
    },
    {
      heading: "How your child would travel",
      blocks: [
        UL(
          item(SMALL_CHILD_TEXT.travel, "KID-1"),
          item(SMALL_CHILD_TEXT.bag, "KID-2"),
          item(SMALL_CHILD_TEXT.carry, "KID-5"),
        ),
      ],
    },
    {
      heading: "Give it extra time",
      blocks: [P(`${SMALL_CHILD_TEXT.earlyIf}: ${SMALL_CHILD_TEXT.earlyThen.charAt(0).toLowerCase()}${SMALL_CHILD_TEXT.earlyThen.slice(1)}`, "KID-3")],
    },
    {
      heading: "If you need a ride",
      blocks: [P(SMALL_CHILD_TEXT.ride, "KID-4")],
    },
    {
      heading: "What to pack",
      blocks: [P(LEAVE_TEXT.perPerson, "LEAVE-2")],
    },
  ],
  sources: [HOWTO.kids, HOWTO.childSeat, HOWTO.evacuation, HOWTO.plan],
  related: ["when-you-must-leave", "building-a-go-bag", "talking-to-your-neighbors"],
  shop: "go-bag",
};
