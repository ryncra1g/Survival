import { BRAND } from "@/lib/brand";
import { LEAVE_TEXT } from "@/lib/plan/leaveText";
import { HOWTO, READY_ALERTS } from "./sources";
import { NOTE, P, UL, item, type Guide } from "./types";

const EV = "https://www.ready.gov/evacuation";

export const leaveGuide: Guide = {
  slug: "when-you-must-leave",
  file: "lib/guides/leave.ts",
  title: "When you must leave: planning an evacuation",
  description: `How to decide now where you would go, how you would get there and what to take if officials tell you to leave home. From ${BRAND.name}.`,
  summary:
    "Most emergencies end with you staying home, and a few mean leaving. The calmest way to leave is to have decided where you would go, how you would get there and what you would take before anyone asks. This guide helps you make those choices ahead of time.",
  sections: [
    {
      heading: "Officials decide",
      blocks: [NOTE("Official evacuation orders override any plan", "If officials tell you to leave, go, using the routes they give.", "GUIDE-LEAVE-1", EV)],
    },
    {
      heading: "Know how you will hear",
      blocks: [P("Sign up for local emergency alerts and learn whether you live in an evacuation zone, so an order means something specific to you. Ready.gov explains how to get alerts.", "GUIDE-LEAVE-2", `${EV} · https://www.ready.gov/alerts`)],
    },
    {
      heading: "Choose where you would go",
      blocks: [
        UL(
          item(LEAVE_TEXT.friends, "LEAVE-6"),
          item(LEAVE_TEXT.second, "LEAVE-7"),
          item(LEAVE_TEXT.hotel, "LEAVE-8"),
          item(LEAVE_TEXT.notSure, "LEAVE-11"),
        ),
        P(LEAVE_TEXT.shelter, "LEAVE-4"),
      ],
    },
    {
      heading: "If you do not have a car",
      blocks: [
        UL(
          item(LEAVE_TEXT.rideFriends, "LEAVE-12"),
          item(LEAVE_TEXT.rideTransit, "LEAVE-13"),
          item(LEAVE_TEXT.rideNotSure, "LEAVE-14"),
        ),
      ],
    },
    {
      heading: "If you have pets",
      blocks: [
        UL(
          item(LEAVE_TEXT.shelterPets, "LEAVE-5"),
          item(LEAVE_TEXT.friendsPets, "LEAVE-9"),
          item(LEAVE_TEXT.hotelPets, "LEAVE-10"),
        ),
      ],
    },
    {
      heading: "What to take",
      blocks: [
        P(LEAVE_TEXT.car, "LEAVE-1"),
        P("The go-bag guide has a full list for each person."),
      ],
    },
    {
      heading: "Practice it",
      blocks: [P("Practice your plan with your household, and with the people you would stay with, so the first time is not the real one.", "GUIDE-LEAVE-3", "https://www.ready.gov/plan")],
    },
  ],
  sources: [HOWTO.evacuation, READY_ALERTS, HOWTO.findShelter, HOWTO.pets, HOWTO.plan],
  related: ["building-a-go-bag", "talking-to-your-neighbors", "planning-with-a-young-child"],
  shop: "go-bag",
};
