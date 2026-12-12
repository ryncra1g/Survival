import { BRAND } from "@/lib/brand";
import { LABELS } from "@/lib/answers/schema";
import { expandLegacy } from "@/lib/catalog/kits";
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
    groups: ["generator", "battery-apt", "battery-house", "two-way"],
    tags: [],
    ids: ["co-alarm", "lights", "batteries", "radio", "power-bank", "ups-router", "inlet-interlock", "gen-cord", "gas-cans", "solar-panel", "battery-whole-home", "starlink-mini", "mesh-radios", "lantern-backup"],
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
    ids: ["kids-pack", "whistle", "mylar-blankets", "phone-cables", "paper-maps", "fire-starter", "first-aid", "lights", "docs-pouch", "hygiene-kit", "power-bank"],
    safety: [],
  },
  {
    slug: "winter-storm",
    title: "Winter storm",
    card: "Warmth, light and keeping pipes from freezing.",
    summary:
      "A winter storm can leave you without power and heat for days. This list is about staying warm safely: sleeping gear, a heater made for indoor use if you choose one, pipe protection, and light and alerts. Build your plan to see what your home and your weather call for.",
    groups: [],
    tags: ["winter"],
    ids: ["co-alarm", "mylar-blankets", "lights", "batteries", "radio", "power-bank"],
    safety: [
      { title: "Indoor heaters", text: INDOOR_HEATER_RULE },
      { title: "Carbon monoxide", text: CO_RULE },
    ],
  },
  {
    slug: "hurricane-and-flood",
    title: "Hurricane and flood",
    card: "Protect windows, keep water out, and have light and alerts.",
    summary:
      "Hurricanes and floods bring high wind, rising water and long outages. This list covers protecting windows, flood supplies for the home, a way to store water before a storm, and light, alerts and a place for your papers. Build your plan to see what applies where you live.",
    groups: ["window"],
    tags: ["hurricane", "flood", "flood_basement"],
    ids: ["tub-bladder", "duct-tape", "radio", "lights", "batteries", "power-bank", "docs-pouch", "co-alarm"],
    safety: [],
  },
  {
    slug: "earthquake",
    title: "Earthquake",
    card: "Secure your home, and keep a light and shoes by the bed.",
    summary:
      "Earthquakes come with no warning, so most of this list is what you set up ahead of time: straps and anchors, a kit by the bed, a whistle, first aid and a way to cut off gas with the help of a professional. Build your plan to see what applies to your home.",
    groups: [],
    tags: ["earthquake"],
    ids: ["first-aid", "whistle", "lights", "radio", "docs-pouch", "mylar-blankets"],
    safety: [],
  },
  {
    slug: "wildfire-and-smoke",
    title: "Wildfire and smoke",
    card: "Clean air at home, a go-bag, and alerts.",
    summary:
      "Wildfire smoke can reach far beyond the fire, and a fire can force you to leave quickly. This list covers cleaner air at home, a go-bag, alerts and your papers. Build your plan to see what applies to your area and your household.",
    groups: ["go-bag", "vehicle-kit"],
    tags: ["wildfire"],
    ids: ["radio", "whistle", "docs-pouch", "first-aid", "lights", "power-bank", "co-alarm"],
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
    (it) => need.ids.flatMap(expandLegacy).includes(it.id) || (it.group !== undefined && need.groups.includes(it.group)) || it.tags.some((t) => !t.startsWith("!") && need.tags.includes(t)),
  );
}

export { INDOOR_HEATER_RULE };
