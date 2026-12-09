import type { Block } from "./document";
import type { ComputedPlan } from "@/lib/rules/engine";
import { NEIGHBOR_CONTACT_ROWS } from "@/lib/rules/constants";
import { HOWTO, type OfficialLink } from "@/lib/zip/resources";

/**
 * "Your neighbors" and "Skills worth learning": two sections every plan has. No quantities, no products, no questions of
 * their own. The text changes a little with answers already given (home type, one person, mobility or a powered device,
 * first-aid skill, a fire extinguisher). Official sources for every claim are in docs/FACTCHECK.md (rows NB-* and SK-*).
 * The neighbor contacts box is a blank table to write in by hand: nothing typed or saved (no free-text answers).
 */

export interface NeighborStep { id: string; text: string; title?: string; why?: string; link?: OfficialLink; see?: { label: string; anchor: string } }

const hasPick = (cp: ComputedPlan, id: string) =>
  cp.budget.owned.some((o) => o.itemId === id) || [...cp.budget.picks, ...cp.budget.deferred].some((p) => p.item.id === id);

export function neighborSteps(cp: ComputedPlan): NeighborStep[] {
  const a = cp.answers;
  const apt = a.homeType === "apartment";
  const needsHelp = a.elderlyOrMobility || a.poweredDevices.length > 0;
  return [
    {
      id: "nb-numbers",
      title: "Swap phone numbers with a neighbor",
      text: `Swap phone numbers with one or two ${apt ? "neighbors on your floor or near your door" : "nearby households"}. Save them in your phone and write them down on paper.`,
      why: "Neighbors are often the closest help, and you may be theirs.",
      link: HOWTO.olderAdults,
    },
    {
      id: "nb-notice",
      title: "Think about who might want a check-in",
      text: "Think about which nearby households have no car, live alone, or might welcome a knock on the door during an outage. Go by what you already know as a neighbor. You don't need to ask about, or write down, anyone's health.",
      link: HOWTO.olderAdults,
    },
    {
      id: "nb-checkin",
      title: "Agree on a simple check-in",
      text: needsHelp
        ? "Ask a neighbor you trust to check on you during an outage, and agree how: a text first, then a knock if you don't reply."
        : "Agree on a simple check-in with them: a text first, then a knock if there's no reply. Decide who checks on whom if the power is out.",
      see: { label: "Communications plan", anchor: "comms" },
    },
    {
      id: "nb-meet",
      title: "Pick a place to meet",
      text: "Pick a place to meet near home, such as the front step, the driveway or the lobby, and a second place in case the first isn't usable.",
      link: HOWTO.plan,
    },
    {
      id: "nb-supplies",
      title: "Tell one trusted neighbor where your supplies are",
      text: "If you're comfortable, tell one trusted neighbor where you keep your emergency supplies, so they can help if you can't get to them.",
      link: HOWTO.olderAdults,
    },
  ];
}

/** The blank, write-by-hand box. Nothing typed into the app and nothing stored: it is only printed or written on. */
export function neighborContactsTable(): Block {
  return {
    type: "table",
    caption: "Neighbor contacts (write these in by hand; nothing here is saved)",
    columns: ["Neighbor (name or door)", "Phone", "Check-in (text, knock or both)"],
    rows: Array.from({ length: NEIGHBOR_CONTACT_ROWS }, () => ["", "", ""]),
    blank: true,
  };
}

/** One line under the blank box: why it saves nothing while the communications plan does (FACTCHECK NB-6). */
export const NEIGHBOR_SAVE_POINTER =
  "Want your contacts saved with your plan? The communications plan, in \"Communications, cash & documents\", saves names, phone numbers and meeting places, encrypted with your plan. This box saves nothing.";

export function skillSteps(cp: ComputedPlan): NeighborStep[] {
  const a = cp.answers;
  const apt = a.homeType === "apartment";
  const steps: NeighborStep[] = [
    {
      id: "sk-firstaid",
      title: a.skills.includes("first_aid") ? "Keep your first aid and CPR current" : "Take a first aid and CPR class",
      text: a.skills.includes("first_aid")
        ? "Refresh your first aid and CPR training when it's due. Classes are often offered by the Red Cross, your local fire department or your local hospital."
        : "Take a first aid and CPR class. Look for one offered by the Red Cross, your local fire department or your local hospital.",
      link: HOWTO.firstAidClass,
    },
    {
      id: "sk-water",
      title: apt ? "Know where your water shutoff is" : "Find and tag your main water shutoff",
      text: apt
        ? "Ask your building manager where the water shutoff for your home is, and make sure everyone in your household knows."
        : "Find the main water shutoff valve where the line enters your home, tag it, and make sure everyone in your household can close it all the way.",
      link: HOWTO.safetySkills,
    },
    {
      id: "sk-panel",
      title: "Find and label your electrical panel",
      text: "Find your electrical panel and label what each breaker controls, so anyone responsible in your household can find it quickly.",
      link: HOWTO.safetySkills,
    },
  ];
  if (hasPick(cp, "extinguisher")) {
    steps.push({
      id: "sk-extinguisher",
      title: "Know how to use a fire extinguisher",
      text: "If you have a fire extinguisher, or once yours arrives, use it only on a small fire, with a clear way out behind you. If you're not sure it's safe, leave and call 911. To use it, remember PASS: Pull the pin, Aim low at the base of the fire, Squeeze the lever slowly and evenly, Sweep the nozzle from side to side. Your fire department can often show you in person.",
      link: HOWTO.extinguisher,
    });
  }
  return steps;
}

export const GAS_CALLOUT = {
  title: "If you smell gas",
  text: "If you smell gas or hear a hissing sound, leave right away and take everyone with you. Call your gas utility or 911 from outside, well away from the building. Don't try to restore gas yourself; only a qualified professional should turn it back on.",
} as const;
