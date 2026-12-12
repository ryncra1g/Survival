import { BRAND } from "@/lib/brand";
import { LABELS } from "@/lib/answers/schema";
import type { CatalogItem } from "@/lib/catalog/types";
import { CO_RULE, INDOOR_HEATER_RULE, TRANSFER_RULE } from "@/lib/safety/required";

/**
 * The public "Shop by need" pages. A need picks catalog items by what the catalog already says: the slots (`groups`), the hazard
 * tags an item is tagged for (`tags`), and a few named items (`ids`). No quantities are typed here: amounts come from the plan.
 * Summaries and why-lines carry no numbers and no safety instructions of their own; where a need involves fuel or a heater, the
 * required safety text from lib/safety/required.ts is inserted by code (`safety`).
 */
export interface Need {
  slug: string;
  /** The page heading and the card title. */
  title: string;
  /** One short line for the card on the index. */
  card: string;
  /** One paragraph at the top of the page. */
  summary: string;
  groups: string[];
  tags: string[];
  ids: string[];
  /** Required safety text for this need, inserted verbatim (never reworded). */
  safety: { title: string; text: string }[];
}

export const NEEDS: Need[] = [
  {
    slug: "power-outage",
    title: "Power outage",
    card: "Light, charging, backup power and the safe way to run it.",
    summary:
      "When the power goes out you want light you can trust, a way to hear alerts, and phones and the internet that keep working. This list starts with the basics, then moves up to backup power. Pick the level that fits your household, and build your plan to see what you actually need.",
    groups: ["generator", "battery-apt", "battery-house"],
    tags: [],
    ids: ["co-alarm", "lights", "batteries", "radio", "power-bank", "ups-router", "inlet-interlock", "gen-cord", "gas-cans", "solar-panel", "battery-whole-home", "starlink-mini"],
    safety: [
      { title: "Generators and carbon monoxide", text: CO_RULE },
      { title: "Connecting a generator to your house", text: TRANSFER_RULE },
    ],
  },
  {
    slug: "three-day-water",
    title: `Water for ${LABELS.scenarioDays[3]}`,
    card: "Containers, treatment and filters for the first days.",
    summary:
      "Water is the first supply to sort out, and it is heavy and bulky. This list covers containers to store it in, a way to treat water if you need to, and filters. The right amount depends on your household, so build your plan to get your numbers.",
    groups: ["water", "filter"],
    tags: [],
    ids: ["tub-bladder", "bleach", "water-tablets"],
    safety: [],
  },
  {
    slug: "food-storage",
    title: "Food storage",
    card: "Storage, a can opener, a cooler and a thermometer.",
    summary:
      "Food you can store and eat without power is most of this list: storage, a manual can opener, a cooler and thermometers so you can tell whether the fridge is still safe. Plates and utensils mean you can eat without washing up. Build your plan to see how much food your household needs.",
    groups: ["food"],
    tags: [],
    ids: ["storage-kit", "can-opener", "coolers", "thermometers", "mess-kit"],
    safety: [],
  },
  {
    slug: "go-bag",
    title: "Go-bag",
    card: "A bag you can grab, and what goes in it.",
    summary:
      "A go-bag is a bag packed in advance so you can leave quickly with what each person needs. This list covers the bag, a few small items that fit inside, and a kit for the car if you have one. Build your plan to get one for each person, with your own amounts.",
    groups: ["go-bag", "vehicle-kit"],
    tags: [],
    ids: ["whistle", "mylar-blankets", "phone-cables", "paper-maps", "fire-starter", "first-aid", "lights", "docs-pouch", "hygiene-kit", "power-bank"],
    safety: [],
  },
];

export const needBySlug = (slug: string) => NEEDS.find((n) => n.slug === slug);
export const needPath = (slug: string) => `/shop/${slug}`;
export const needTitle = (n: Need) => `${n.title}: what to get · ${BRAND.name}`;
export const needDescription = (n: Need) => `${n.card} Our own price ranges, ranked by safety first, with no commission or price in the order. From ${BRAND.name}.`;

/** Which catalog items a need lists (before the level, the review gate and the Buy-link gate). */
export function itemsForNeed(need: Need, catalog: readonly CatalogItem[]): CatalogItem[] {
  return catalog.filter(
    (it) => need.ids.includes(it.id) || (it.group !== undefined && need.groups.includes(it.group)) || it.tags.some((t) => !t.startsWith("!") && need.tags.includes(t)),
  );
}

export { INDOOR_HEATER_RULE };
