import { SMALL_CHILD_MAX_AGE } from "@/lib/rules/constants";
import type { CatalogItem } from "./types";

/**
 * Seed gear catalog. Specs first, example models second. Prices are approximate US retail
 * ranges at review time and WILL drift — re-review every 6 months (admin flags stale items).
 * Example models are illustrative, not endorsements. No affiliate links are seeded.
 *
 * `qty` strings are resolved by the rules engine (see lib/rules/gear.ts).
 */
const R = "2026-11-01";
/**
 * Items added without an owner review (PR M and later). Their prices and specs are estimates, so they get a review date old
 * enough to show as "due for a re-check" in /admin (over 90 days) but not yet old enough for the engine to hide them from new
 * plans (183 days). It is NOT a real review date: the owner reviews each item, then uses Mark reviewed. If an item is never
 * reviewed, the engine stops offering it on its own about 183 days after this date.
 */
const UNREVIEWED = "2026-08-15";

type Seed = Omit<CatalogItem, "affiliateUrl" | "notes" | "active" | "essential" | "reviewedAt" | "stage"> &
  Partial<Pick<CatalogItem, "essential" | "notes" | "reviewedAt" | "stage">>;

const seed: Seed[] = [
  // ---------------- Phase 1: life safety ----------------
  {
    id: "co-alarm", category: "Life safety", name: "Carbon monoxide alarm",
    spec: "UL 2034 listed, battery or plug-in with battery backup, digital readout; one per floor and outside each sleeping area",
    models: ["Kidde KN-COPP-3", "First Alert CO605"], priceLow: 20, priceHigh: 40, tier: 1, phase: 1, priority: 1,
    qty: "co_alarms", tags: [], essential: true,
  },
  {
    id: "water-jug", category: "Water", name: "7-gallon water container",
    spec: "Food-grade HDPE (#2), BPA-free, with spigot; stack no more than 2 high",
    models: ["Reliance Aqua-Tainer 7 gal", "Scepter 7 gal water container"], priceLow: 20, priceHigh: 35, tier: 1, phase: 1, priority: 2,
    qty: "water_jugs", tags: ["!short_on_space"], group: "water", level: "standard",
  },
  {
    id: "water-gallons", category: "Water", name: "Gallon water jugs or refilled bottles (low-cost)",
    spec: "Store-bought 1-gallon water, or clean 2-liter soda bottles refilled with tap water (not milk jugs)",
    models: ["Any store-brand gallon water"], priceLow: 1, priceHigh: 1.5, tier: 1, phase: 1, priority: 2,
    qty: "water_gallons", tags: ["!short_on_space"], essential: true, group: "water", level: "essential",
  },
  {
    id: "water-drum", stage: "w2", category: "Water", name: "55-gallon water drum kit",
    spec: "Food-grade blue HDPE drum with bung wrench and siphon/hand pump; keep off bare concrete",
    models: ["Augason Farms 55-gallon kit", "Emergency Essentials 55-gal barrel"], priceLow: 90, priceHigh: 160, tier: 2, phase: 1, priority: 3,
    qty: "water_drums", tags: ["large_storage"],
  },
  {
    id: "tub-bladder", category: "Water", name: "Bathtub water bladder",
    spec: "Food-grade liner that fills a bathtub (~100 gal) when a storm is forecast",
    models: ["WaterBOB 100 gal"], priceLow: 25, priceHigh: 40, tier: 1, phase: 1, priority: 4, qty: 1, tags: [],
  },
  {
    id: "bleach", category: "Water", name: "Unscented household bleach",
    spec: "Regular, unscented 6–8.25% sodium hypochlorite; no splash-less or scented types; replace yearly",
    models: ["Any store brand"], priceLow: 4, priceHigh: 8, tier: 1, phase: 1, priority: 5, qty: 1, tags: [], essential: true,
  },
  {
    // D6 water kit: the light backup treatment method.
    id: "water-tablets", category: "Water", name: "Water treatment tablets (chlorine dioxide)",
    spec: "Chlorine dioxide tablets as a light backup to your filter or boiling; follow the label for amount and wait time",
    models: ["Katadyn Micropur MP1", "Aquamira water treatment tablets"], priceLow: 10, priceHigh: 20, tier: 1, phase: 3, priority: 6, qty: 1, tags: [],
  },
  {
    // D6 water kit: spare elements for the household filter.
    id: "filter-spare", category: "Water", name: "Spare filter elements or cartridges",
    spec: "Replacement elements for your household filter, or a backflush kit; match your filter's brand and model",
    models: ["Your filter maker's replacement elements"], priceLow: 20, priceHigh: 60, tier: 2, phase: 3, priority: 7, qty: 1, tags: ["filter_kit"],
  },
  {
    id: "filter-basic", stage: "w2", category: "Water", name: "Hollow-fiber water filter",
    spec: "0.1-micron hollow fiber (removes bacteria & protozoa; boil or disinfect for viruses); gravity or squeeze",
    models: ["Sawyer Squeeze", "LifeStraw Family 2.0"], priceLow: 35, priceHigh: 90, tier: 1, phase: 1, priority: 6,
    qty: 1, tags: ["needs_filter"], group: "filter", level: "essential", essential: true,
  },
  {
    id: "filter-gravity", stage: "far", category: "Water", name: "Countertop gravity filter",
    spec: "Gravity system with independent test results (NSF/ANSI 53 or P231 where available), ≥2 gal/hour",
    models: ["Berkey-style gravity system", "LifeStraw Community"], priceLow: 250, priceHigh: 450, tier: 3, phase: 3, priority: 4,
    qty: 1, tags: ["needs_filter"], group: "filter", level: "premium",
  },
  {
    id: "headlamps", category: "Light", name: "Headlamps",
    spec: "AA/AAA headlamp per person (≥200 lumens); no candles",
    models: ["Black Diamond Astro","Energizer Vision headlamp"], priceLow: 15, priceHigh: 30, tier: 1, phase: 1, priority: 7,
    qty: "people", tags: [], essential: true, notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "lanterns", category: "Light", name: "LED lantern",
    spec: "A battery LED lantern for the room you use most; no candles",
    models: ["Any battery LED lantern"], priceLow: 10, priceHigh: 20, tier: 1, phase: 1, priority: 7,
    qty: "lanterns", tags: [], essential: true, notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "lantern-backup", category: "Light", name: "Backup LED lantern",
    spec: "A second battery LED lantern, so there is light in another room if one fails; no candles",
    models: ["Any battery LED lantern"], priceLow: 10, priceHigh: 20, tier: 1, phase: 1, priority: 7,
    qty: 1, tags: [], optional: true, reviewedAt: UNREVIEWED,
    notes: "Optional extra (PR U): not in the default list, total or progress. Same product as the lantern; its own Buy and I have this.",
  },

  {
    id: "batteries", category: "Light", name: "AA/AAA battery stock",
    spec: "Bulk alkaline or rechargeable NiMH (pre-charged); store at room temperature",
    models: ["Amazon Basics bulk", "Panasonic eneloop"], priceLow: 20, priceHigh: 40, tier: 1, phase: 1, priority: 8, qty: 1, tags: [],
  },
  {
    id: "radio", category: "Communications", name: "NOAA weather radio",
    spec: "NOAA Weather Radio with SAME alerts, hand-crank + USB charging",
    models: ["Midland ER310", "Eton FRX3"], priceLow: 50, priceHigh: 80, tier: 1, phase: 1, priority: 9, qty: 1, tags: [],
  },
  {
    id: "first-aid", category: "First aid", name: "First aid kit",
    spec: "200+ piece kit with trauma pads, gauze, tape, elastic wrap, gloves, thermometer, tweezers, shears",
    models: ["Adventure Medical Kits Family", "American Red Cross Deluxe Family Kit"], priceLow: 30, priceHigh: 80, tier: 1, phase: 1, priority: 10,
    qty: 1, tags: [], essential: true,
  },
  {
    id: "extinguisher", category: "Life safety", name: "Fire extinguisher",
    spec: "ABC-rated, 2-A:10-B:C or larger, rechargeable metal valve; one per floor + kitchen",
    models: ["First Alert PRO5", "Kidde Pro 210"], priceLow: 30, priceHigh: 60, tier: 1, phase: 1, priority: 11, qty: "floors", tags: [],
  },
  {
    id: "thermometers", category: "Food", name: "Fridge/freezer thermometers",
    spec: "Appliance thermometers to check the 40°F / 0°F food-safety lines",
    models: ["Rubbermaid appliance thermometer"], priceLow: 8, priceHigh: 15, tier: 1, phase: 1, priority: 12, qty: 1, tags: [],
  },
  {
    id: "buddy-heater", category: "Heat", name: "Indoor-rated portable propane heater",
    spec: "Rated for indoor use, with oxygen depletion sensor (ODS) and tip-over shutoff; use only with a working CO alarm and the ventilation the manual requires",
    models: ["Mr. Heater Portable Buddy (MH9BX)", "Mr. Heater Big Buddy (MH18B)"], priceLow: 100, priceHigh: 200, tier: 1, phase: 1, priority: 13,
    qty: 1, tags: ["needs_backup_heat", "house_or_townhouse", "winter"],
  },
  {
    id: "propane-1lb", category: "Heat", name: "1-lb propane cylinders (heater fuel)",
    spec: "DOT-approved 1-lb cylinders; store outdoors or in a detached shed, never in living space",
    models: ["Coleman 1-lb propane"], priceLow: 30, priceHigh: 50, tier: 1, phase: 1, priority: 14,
    qty: 1, tags: ["needs_backup_heat", "house_or_townhouse", "winter"], notes: "Priced per 4-pack",
  },
  {
    id: "sleep-system", category: "Heat", name: "Cold-rated sleeping bags",
    spec: "Rated 0–20°F (EN/ISO comfort rating where listed), one per person",
    models: ["TETON Sports Celsius 0°F", "Coleman North Rim 0°F"], priceLow: 40, priceHigh: 90, tier: 1, phase: 1, priority: 15,
    qty: "people", tags: ["winter"],
  },
  {
    id: "pipe-sleeves", category: "Heat", name: "Foam pipe sleeves",
    spec: "Foam pipe sleeves for exposed pipes",
    models: ["Frost King foam sleeves"], priceLow: 10, priceHigh: 25, tier: 1, phase: 1, priority: 16,
    qty: 1, tags: ["winter","house_or_townhouse"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "faucet-covers", category: "Heat", name: "Outdoor faucet covers",
    spec: "Insulated covers for outdoor faucets",
    models: ["Any outdoor faucet cover"], priceLow: 5, priceHigh: 15, tier: 1, phase: 1, priority: 16,
    qty: 1, tags: ["winter","house_or_townhouse"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "med-battery", category: "Medical power", name: "Battery backup for powered medical device",
    spec: "Battery or power station approved/recommended by the device maker; capacity for at least 2 nights",
    models: ["Device-maker battery pack", "Jackery Explorer 1000 v2"], priceLow: 250, priceHigh: 800, tier: 1, phase: 1, priority: 1,
    qty: 1, tags: ["medical_device"], essential: true,
  },
  {
    id: "well-switch", stage: "w2", category: "Power", name: "Manual transfer switch for well pump",
    spec: "Manual transfer switch sized for the well pump circuit (often 240 V); installed by a licensed electrician",
    models: ["Reliance Controls 31406CRK", "Generac 6853"], priceLow: 400, priceHigh: 1200, tier: 2, phase: 1, priority: 2,
    qty: 1, tags: ["well"], notes: "Range includes typical install cost",
  },
  {
    id: "power-bank", category: "Power", name: "USB power bank",
    spec: "20,000 mAh or larger, USB-C PD; keeps a phone running 3–4 days (one per adult is ideal)",
    models: ["Anker PowerCore 20K", "INIU 20000 mAh"], priceLow: 25, priceHigh: 45, tier: 1, phase: 1, priority: 9,
    qty: "adults", tags: [],
  },
  {
    id: "quake-straps", category: "Earthquake", name: "Water-heater strap kit",
    spec: "Seismic water-heater strap kit",
    models: ["QuakeHOLD! strap kit"], priceLow: 15, priceHigh: 35, tier: 1, phase: 1, priority: 3,
    qty: 1, tags: ["earthquake","house_or_townhouse"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "quake-anchors", category: "Earthquake", name: "Furniture and TV anchors",
    spec: "Furniture and TV anchor straps or brackets for tall or heavy pieces",
    models: ["Any furniture and TV anchor kit"], priceLow: 10, priceHigh: 25, tier: 1, phase: 1, priority: 3,
    qty: 1, tags: ["earthquake","house_or_townhouse"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "shutoff-wrench", category: "Earthquake", name: "Gas and water shutoff wrench",
    spec: "A gas and water shutoff wrench kept by the meter. Not the same as an adjustable wrench",
    models: ["Rothenberger 4-in-1 shutoff wrench"], priceLow: 8, priceHigh: 20, tier: 1, phase: 1, priority: 3,
    qty: 1, tags: ["earthquake","house_or_townhouse"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "quake-bedside", category: "Earthquake", name: "Bedside kit",
    spec: "Sturdy shoes, flashlight and work gloves in a bag tied to each bed (broken glass is the #1 quake injury)",
    models: ["Any — use old sneakers"], priceLow: 15, priceHigh: 30, tier: 1, phase: 1, priority: 4,
    qty: "adults", tags: ["earthquake"],
  },
  {
    id: "n95-masks", category: "Wildfire", name: "N95 masks",
    spec: "NIOSH-approved N95 masks, in fit-tested sizes for each person",
    models: ["3M Aura 9205+"], priceLow: 20, priceHigh: 30, tier: 1, phase: 1, priority: 5,
    qty: "people", tags: ["wildfire"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "hepa-purifier", category: "Wildfire", name: "HEPA air purifier",
    spec: "A HEPA purifier sized for your safe room",
    models: ["Coway AP-1512HH"], priceLow: 100, priceHigh: 220, tier: 1, phase: 1, priority: 5,
    qty: 1, tags: ["wildfire"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "flood-bins", category: "Flood", name: "Waterproof storage bins",
    spec: "Waterproof latching bins for documents and valuables, kept on an upper shelf",
    models: ["Sterilite latching totes"], priceLow: 20, priceHigh: 50, tier: 1, phase: 2, priority: 6,
    qty: 1, tags: ["flood","house_or_townhouse"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "flood-barriers", category: "Flood", name: "Sandbags or flood barriers",
    spec: "Sandbags or water-activated flood barriers for door thresholds",
    models: ["Quick Dam water-activated bags"], priceLow: 30, priceHigh: 100, tier: 1, phase: 2, priority: 6,
    qty: 1, tags: ["flood","house_or_townhouse"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "mobility-kit", category: "Accessibility", name: "Mobility & access kit",
    spec: "Spare cane/walker tips, a backup manual wheelchair or transfer aid if one is used, extra hearing-aid batteries, a whistle, and a laminated list of needs and contacts",
    models: ["Any — match current equipment"], priceLow: 30, priceHigh: 150, tier: 1, phase: 1, priority: 6,
    qty: 1, tags: ["mobility"],
  },
  // ---------------- Phase 2: power + food ----------------
  {
    id: "generator-dual", stage: "w2", category: "Power", name: "Dual-fuel inverter generator",
    spec: "3,500–4,500 W running, inverter (clean power), gasoline + propane, built-in CO auto-shutoff, ≤ 65 dBA",
    models: ["Champion 4500W dual-fuel inverter", "Westinghouse iGen4500DF"], priceLow: 900, priceHigh: 1500, tier: 3, phase: 2, priority: 2,
    qty: 1, tags: ["recommend_generator"], group: "generator", level: "standard",
  },
  {
    id: "generator-small", stage: "w2", category: "Power", name: "Small inverter generator",
    spec: "2,200–2,500 W inverter with CO auto-shutoff (runs fridge, furnace blower via inlet, charging)",
    models: ["Champion 2500W inverter", "Honda EU2200i"], priceLow: 550, priceHigh: 1200, tier: 2, phase: 2, priority: 3,
    qty: 1, tags: ["recommend_generator"], group: "generator", level: "essential", notes: "Picked instead of the dual-fuel model when the budget is tighter",
  },
  {
    id: "generator-inlet", stage: "w2", category: "Power", name: "Generator power inlet box (electrician-installed)",
    spec: "A power inlet box, installed by a licensed electrician (permit where required)",
    models: ["Reliance Controls PB30 inlet"], priceLow: 300, priceHigh: 900, tier: 2, phase: 2, priority: 3,
    qty: 1, tags: ["has_generator","fuel_furnace","house_or_townhouse"], requiresGroup: "generator", notes: "Range includes typical install cost. Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "panel-interlock", stage: "w2", category: "Power", name: "Panel interlock kit or transfer switch (electrician-installed)",
    spec: "A panel interlock kit or a transfer switch, installed by a licensed electrician (permit where required)",
    models: ["Panel-maker interlock kit"], priceLow: 200, priceHigh: 600, tier: 2, phase: 2, priority: 3,
    qty: 1, tags: ["has_generator","fuel_furnace","house_or_townhouse"], requiresGroup: "generator", notes: "Range includes typical install cost. Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "generator-cord", stage: "w2", category: "Power", name: "Generator cord for a power inlet (L14-30)",
    spec: "L14-30 generator cord for a power inlet",
    models: ["Conntek L14-30 25 ft"], priceLow: 40, priceHigh: 80, tier: 1, phase: 2, priority: 5,
    qty: 1, tags: ["has_generator","fuel_furnace","house_or_townhouse"], bundle: true, requiresGroup: "generator", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "gen-extension-cord", stage: "w2", category: "Power", name: "Outdoor-rated extension cords (12-gauge)",
    spec: "12-gauge outdoor-rated extension cords long enough to keep the generator 20+ ft from the house",
    models: ["Southwire 12/3 outdoor cord"], priceLow: 30, priceHigh: 60, tier: 1, phase: 2, priority: 5,
    qty: 1, tags: ["has_generator","house_or_townhouse"], bundle: true, requiresGroup: "generator", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "fuel-cans", stage: "w2", category: "Fuel", name: "5-gallon gas cans",
    spec: "Approved 5-gal cans; store in a detached shed or well-ventilated area away from ignition sources",
    models: ["Scepter SmartControl 5 gal"], priceLow: 22, priceHigh: 32, tier: 1, phase: 2, priority: 6,
    qty: "gas_cans", tags: ["has_generator","house_or_townhouse"], bundle: true, requiresGroup: "generator", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "fuel-stabilizer", stage: "w2", category: "Fuel", name: "Fuel stabilizer",
    spec: "Fuel stabilizer for stored gasoline",
    models: ["STA-BIL Storage"], priceLow: 8, priceHigh: 15, tier: 1, phase: 2, priority: 6,
    qty: 1, tags: ["has_generator","house_or_townhouse"], bundle: true, requiresGroup: "generator", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "propane-20", stage: "w2", category: "Fuel", name: "20-lb propane cylinders",
    spec: "Filled 20-lb cylinders with OPD valves; store outdoors upright",
    models: ["Blue Rhino exchange", "Worthington 20 lb"], priceLow: 50, priceHigh: 70, tier: 2, phase: 2, priority: 7,
    qty: 2, requiresGroup: "generator", tags: ["has_generator", "house_or_townhouse"],
  },
  {
    id: "power-station", stage: "w2", category: "Power", name: "Portable power station",
    spec: "1–2 kWh LiFePO4, pure sine wave, ≥1,500 W output; runs lights, phones, router, fans indoors with no fumes",
    models: ["EcoFlow DELTA 2", "Anker SOLIX C1000"], priceLow: 400, priceHigh: 900, tier: 2, phase: 2, priority: 3,
    qty: 1, tags: ["apartment"], group: "battery-apt", level: "standard",
  },
  {
    id: "camp-stove", stage: "w2", category: "Cooking", name: "Two-burner propane camp stove (outdoor use only)",
    spec: "Two-burner propane stove with wind guards; for outdoor use only, 20+ ft from doors and windows",
    models: ["Coleman Classic 2-burner", "Camp Chef Everest 2X"], priceLow: 50, priceHigh: 150, tier: 1, phase: 2, priority: 8,
    qty: 1, tags: ["needs_alt_cooking", "house_or_townhouse"],
  },
  {
    id: "coolers", stage: "w2", category: "Food", name: "Multi-day cooler",
    spec: "Rotomolded or 5-day-rated cooler, 45–70 qt",
    models: ["Coleman Xtreme 70 qt", "Igloo MaxCold"], priceLow: 40, priceHigh: 90, tier: 1, phase: 2, priority: 9, qty: 1, tags: [],
  },
  {
    id: "food-buckets", category: "Food", name: "Food-grade 5-gallon buckets",
    spec: "Food-grade 5-gal buckets for rice, beans or oats; enough buckets for your bulk staples",
    models: ["Any food-grade 5-gallon bucket"], priceLow: 6, priceHigh: 10, tier: 1, phase: 2, priority: 10,
    qty: "food_buckets", tags: [], notes: "Priced per bucket (estimate); the plan sizes the count to the bulk staples (D7). Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "gamma-lids", category: "Food", name: "Gamma seal lids",
    spec: "A gamma seal lid for each bucket",
    models: ["Gamma Seal lid"], priceLow: 8, priceHigh: 12, tier: 1, phase: 2, priority: 10,
    qty: "food_buckets", tags: [], notes: "Priced per lid (estimate). Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "mylar-bags", category: "Food", name: "Mylar bags",
    spec: "A mylar bag for each bucket",
    models: ["ShieldPro mylar bags"], priceLow: 2, priceHigh: 4, tier: 1, phase: 2, priority: 10,
    qty: "food_buckets", tags: [], notes: "Priced per bag (estimate). Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "oxygen-absorbers", category: "Food", name: "Oxygen absorbers",
    spec: "Oxygen absorbers for each bucket",
    models: ["Any oxygen absorber packs"], priceLow: 3, priceHigh: 6, tier: 1, phase: 2, priority: 10,
    qty: "food_buckets", tags: [], notes: "Priced per bucket's worth (estimate). Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "bucket-toilet", category: "Sanitation", name: "Bucket toilet with seat",
    spec: "A 5-gal bucket toilet with a seat; two-bucket setup. Liners are the heavy-duty bags in this kit",
    models: ["Reliance Luggable Loo","Camco bucket toilet seat"], priceLow: 20, priceHigh: 40, tier: 1, phase: 2, priority: 11,
    qty: 1, tags: [], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "toilet-absorbent", category: "Sanitation", name: "Toilet absorbent (cat litter or sawdust)",
    spec: "Absorbent for the bucket toilet: cat litter or sawdust",
    models: ["Any unscented cat litter"], priceLow: 5, priceHigh: 12, tier: 1, phase: 2, priority: 11,
    qty: 1, tags: [], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "window-plywood", category: "Storm", name: "Window protection (plywood or film)",
    spec: "Pre-cut 5/8\" exterior plywood with clips, or impact-rated window film, sized to your windows",
    models: ["PlyLox window clips"], priceLow: 150, priceHigh: 300, tier: 1, phase: 2, priority: 12,
    qty: 1, tags: ["hurricane", "house_or_townhouse"], group: "window", level: "essential",
  },
  {
    id: "window-protection", stage: "w2", category: "Storm", name: "Window protection (storm panels or shutters)",
    spec: "Code-approved storm panels, accordion or roll-down shutters",
    models: ["Storm panel kits", "Accordion shutters"], priceLow: 300, priceHigh: 600, tier: 2, phase: 2, priority: 12,
    qty: 1, tags: ["hurricane", "house_or_townhouse"], group: "window", level: "standard",
  },
  {
    id: "sump-pump", stage: "w2", category: "Storm", name: "Battery backup sump pump",
    spec: "Battery backup sump pump with alarm",
    models: ["Basement Watchdog Big Dog","Wayne ESP25"], priceLow: 200, priceHigh: 400, tier: 2, phase: 2, priority: 13,
    qty: 1, tags: ["flood_basement"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "sump-battery", stage: "w2", category: "Storm", name: "Deep-cycle battery for the sump pump",
    spec: "A deep-cycle battery for the backup pump",
    models: ["Any deep-cycle marine battery"], priceLow: 100, priceHigh: 200, tier: 2, phase: 2, priority: 13,
    qty: 1, tags: ["flood_basement"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "firewood", stage: "w2", category: "Heat", name: "Seasoned firewood",
    spec: "Seasoned hardwood (<20% moisture), stored off the ground and covered; chimney inspected yearly",
    models: ["Local supplier (by the cord)"], priceLow: 250, priceHigh: 450, tier: 1, phase: 2, priority: 1,
    qty: 1, tags: ["wood_heat", "winter"],
  },
  {
    id: "battery-fans", category: "Heat", name: "Rechargeable battery fans",
    spec: "Rechargeable USB fans for heat-wave outages",
    models: ["Geek Aire rechargeable fan","Treva battery fan"], priceLow: 20, priceHigh: 60, tier: 1, phase: 2, priority: 14,
    qty: 1, tags: ["hot_climate"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "cooling-towels", category: "Heat", name: "Cooling towels",
    spec: "Cooling towels for heat-wave outages",
    models: ["Any cooling towel"], priceLow: 10, priceHigh: 25, tier: 1, phase: 2, priority: 14,
    qty: 1, tags: ["hot_climate"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  // ---------------- À la carte levels: essential / premium alternatives ----------------
  {
    id: "water-bricks", category: "Water", name: "Stackable water bricks",
    spec: "Rigid 3.5-gal stackable BPA-free bricks with spigot caps; stack 4–5 high in a closet or under shelves",
    models: ["WaterBrick 3.5 gal", "Augason Farms stackable"], priceLow: 25, priceHigh: 35, tier: 3, phase: 1, priority: 2,
    qty: "water_bricks", tags: [], group: "water", level: "premium",
  },
  // PR 5: the home kit container. Price and models are estimates; FACTCHECK SPACE-3.
  {
    id: "home-kit-tote", category: "Comfort", name: "Home kit tote (3-day kit)",
    spec: "A lidded tote or bin, about 20 to 30 gallons, that holds your first 3 days (water, food, first aid, light, radio) together in one place everyone in your household knows",
    models: ["Any sturdy lidded storage tote", "A rolling tote if you will need to move it"], priceLow: 15, priceHigh: 40, tier: 1, phase: 1, priority: 12,
    qty: 1, tags: [],
  },
  // PR 4: the optional bike. Price and models are estimates; FACTCHECK BIKE-1.
  {
    id: "bike-repair", category: "Comfort", name: "Bike repair kit",
    spec: "Patch kit, spare tube and hand pump in one compact kit",
    models: ["Any compact bike repair kit"], priceLow: 15, priceHigh: 30, tier: 1, phase: 2, priority: 60,
    qty: 1, tags: ["bike"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "bike-lights", category: "Comfort", name: "Front and rear bike lights",
    spec: "Rechargeable front and rear lights",
    models: ["Any rechargeable front and rear light set"], priceLow: 10, priceHigh: 25, tier: 1, phase: 2, priority: 60,
    qty: 1, tags: ["bike"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "bike-lock", category: "Comfort", name: "Bike lock",
    spec: "A lock for short trips",
    models: ["Any bike lock"], priceLow: 15, priceHigh: 40, tier: 1, phase: 2, priority: 60,
    qty: 1, tags: ["bike"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  // Gap G3: when someone is short on space, the water slot offers a compact (stackable) option at every level,
  // not only Premium. Prices and models are estimates; FACTCHECK GAP-3.
  {
    id: "water-compact-brick-basic", category: "Water", name: "Stackable water cubes, basic (compact)",
    spec: "Square-sided 3–4 gallon food-grade (HDPE #2) containers that stack in a closet or under a bed; basic cap",
    models: ["Any stackable 3.5-gal food-grade water container"], priceLow: 12, priceHigh: 20, tier: 1, phase: 1, priority: 2,
    qty: "water_bricks", tags: ["short_on_space"], essential: true, group: "water", level: "essential",
  },
  {
    id: "water-compact-brick", category: "Water", name: "Stackable water bricks with spigot (compact)",
    spec: "Rigid 3.5-gal stackable BPA-free bricks with spigot caps; stack 4–5 high in a closet or under shelves",
    models: ["WaterBrick 3.5 gal"], priceLow: 20, priceHigh: 30, tier: 2, phase: 1, priority: 2,
    qty: "water_bricks", tags: ["short_on_space"], group: "water", level: "standard",
  },
  {
    id: "generator-standby", stage: "far", category: "Power", name: "Whole-home standby generator (professionally installed)",
    spec: "14–24 kW standby unit on a pad outdoors, natural gas or propane, automatic transfer switch, installed with permits by licensed electrician and plumber",
    models: ["Generac Guardian 22 kW", "Kohler 20RESCL"], priceLow: 9000, priceHigh: 18000, tier: 4, phase: 2, priority: 2,
    qty: 1, tags: ["recommend_generator", "house_or_townhouse"], group: "generator", level: "premium",
    excludes: ["fuel-cans", "fuel-stabilizer", "generator-cord", "gen-extension-cord", "propane-20", "generator-inlet", "panel-interlock"], notes: "Range includes typical installation",
  },
  {
    id: "power-station-small", stage: "w2", category: "Power", name: "Small power station",
    spec: "300–700 Wh LiFePO4 with AC outlets; phones, lights, router and a fan for a day or two",
    models: ["Jackery Explorer 300 Plus", "EcoFlow River 2 Pro"], priceLow: 200, priceHigh: 450, tier: 1, phase: 2, priority: 3,
    qty: 1, tags: ["apartment"], group: "battery-apt", level: "essential",
  },
  {
    id: "power-station-large", stage: "far", category: "Power", name: "Large expandable power station",
    spec: "3–4 kWh expandable LiFePO4, 3,000 W+ output; runs a fridge, CPAP and lights for days, pairs with solar",
    models: ["EcoFlow DELTA Pro", "Anker SOLIX F3800"], priceLow: 2200, priceHigh: 3800, tier: 4, phase: 2, priority: 3,
    qty: 1, tags: ["apartment"], group: "battery-apt", level: "premium",
  },
  {
    id: "power-station-house-large", stage: "far", category: "Power", name: "Large expandable power station (quiet hours)",
    spec: "3–4 kWh expandable LiFePO4; covers overnight loads silently and pairs with solar panels",
    models: ["EcoFlow DELTA Pro", "Anker SOLIX F3800"], priceLow: 2200, priceHigh: 3800, tier: 4, phase: 3, priority: 1,
    qty: 1, tags: ["house_or_townhouse", "!owns_solar"], group: "battery-house", level: "premium",
  },
  {
    id: "filter-gravity-bag", stage: "far", category: "Water", name: "Gravity bag filter",
    spec: "Hang-and-forget gravity bag, 0.2-micron hollow fiber, filters several liters per minute for a whole household",
    models: ["Platypus GravityWorks 4L", "Sawyer Gravity system"], priceLow: 90, priceHigh: 140, tier: 2, phase: 1, priority: 6,
    qty: 1, tags: ["needs_filter"], group: "filter", level: "standard",
  },
  {
    id: "frs-radios", category: "Communications", name: "FRS walkie-talkies",
    spec: "License-free FRS pair, AA or rechargeable, for household use within about a mile",
    models: ["Motorola Talkabout T110", "Cobra RX100"], priceLow: 25, priceHigh: 45, tier: 1, phase: 3, priority: 3,
    qty: 1, tags: [], group: "two-way", level: "essential",
  },
  {
    id: "sat-messenger", stage: "far", category: "Communications", name: "Satellite messenger",
    spec: "Two-way satellite texting and SOS with no cell service; needs a monthly plan (about $20–$70/mo)",
    models: ["Garmin inReach Mini 2", "ZOLEO"], priceLow: 200, priceHigh: 400, tier: 3, phase: 3, priority: 3,
    qty: 1, tags: [], group: "two-way", level: "premium",
  },
  {
    id: "go-bag-basic", category: "Evacuation", name: "Go-bag from a backpack you own",
    spec: "Any sturdy backpack + the go-bag checklist; buy only the missing pieces (headlamp, water bottle, first aid)",
    models: ["Any backpack you already own"], priceLow: 20, priceHigh: 40, tier: 1, phase: 3, priority: 7,
    qty: "adults", tags: ["evacuation"], group: "go-bag", level: "essential",
  },
  {
    id: "go-bag-kit", stage: "w2", category: "Evacuation", name: "Premium pre-packed go-bag",
    spec: "Pre-packed 3-day kit in a weatherproof pack: water filter, stove (outdoor use), shelter, first aid, light, power bank",
    models: ["Uncharted Supply Co. The Seventy2", "Preppi PREPPI72"], priceLow: 300, priceHigh: 450, tier: 3, phase: 3, priority: 7,
    qty: "adults", tags: ["evacuation"], group: "go-bag", level: "premium",
  },
  {
    id: "tarp-shelter", stage: "w2", category: "Evacuation", name: "Tarp shelter kit",
    spec: "Two 10×12 ft heavy tarps, 100 ft paracord, stakes, ground cloth; quick rain-and-wind shelter",
    models: ["Any heavy-duty poly tarp kit"], priceLow: 50, priceHigh: 100, tier: 1, phase: 3, priority: 9,
    qty: 1, tags: ["raw_land"], group: "shelter", level: "essential", excludes: ["tent-tarps", "tent-paracord"],
  },
  {
    id: "canvas-tent", stage: "far", category: "Evacuation", name: "Canvas bell or cabin tent",
    spec: "Four-season canvas tent for long stays, breathable and warmer than nylon; sized for the whole household",
    models: ["White Duck Regatta bell tent", "Kodiak Canvas Flex-Bow"], priceLow: 600, priceHigh: 1400, tier: 3, phase: 3, priority: 9,
    qty: 1, tags: ["raw_land"], group: "shelter", level: "premium", excludes: ["tent-tarps", "tent-paracord"],
  },
  {
    id: "vehicle-kit-basic", category: "Evacuation", name: "Basic vehicle kit",
    spec: "Jumper cables, tire gauge, flashlight, blanket, paper map",
    models: ["Any roadside emergency kit"], priceLow: 35, priceHigh: 70, tier: 1, phase: 3, priority: 8,
    qty: 1, tags: ["vehicles","evacuation"], group: "vehicle-kit", level: "essential", excludes: ["vehicle-jump-starter", "vehicle-inflator", "vehicle-strap", "vehicle-atlas", "vehicle-cargo-box"],
  },
  {
    id: "vehicle-jump-starter", category: "Evacuation", name: "Lithium jump starter with power bank",
    spec: "Lithium jump starter with a built-in USB power bank",
    models: ["NOCO Boost GB40"], priceLow: 60, priceHigh: 110, tier: 1, phase: 3, priority: 9,
    qty: 1, tags: ["vehicles","evacuation"], bundle: true, requiresGroup: "vehicle-kit", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "vehicle-inflator", category: "Evacuation", name: "12 V tire inflator",
    spec: "A 12 V tire inflator or compressor",
    models: ["AstroAI tire inflator"], priceLow: 20, priceHigh: 40, tier: 1, phase: 3, priority: 9,
    qty: 1, tags: ["vehicles","evacuation"], bundle: true, requiresGroup: "vehicle-kit", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "vehicle-strap", category: "Evacuation", name: "Tow or recovery strap",
    spec: "A tow or recovery strap",
    models: ["Any tow strap"], priceLow: 15, priceHigh: 35, tier: 1, phase: 3, priority: 9,
    qty: 1, tags: ["vehicles","evacuation"], bundle: true, requiresGroup: "vehicle-kit", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "vehicle-atlas", category: "Evacuation", name: "Paper road atlas",
    spec: "A paper road atlas for the car",
    models: ["Any road atlas"], priceLow: 8, priceHigh: 20, tier: 1, phase: 3, priority: 9,
    qty: 1, tags: ["vehicles","evacuation"], bundle: true, requiresGroup: "vehicle-kit", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "vehicle-cargo-box", stage: "w2", category: "Evacuation", name: "Rooftop cargo box",
    spec: "A rooftop cargo box for gear",
    models: ["Thule Force XT cargo box"], priceLow: 350, priceHigh: 800, tier: 3, phase: 3, priority: 9,
    qty: 1, tags: ["vehicles","evacuation"], bundle: true, requiresGroup: "vehicle-kit", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "traction-boards", stage: "w2", category: "Evacuation", name: "Traction boards",
    spec: "Traction boards for getting a vehicle unstuck",
    models: ["MAXTRAX traction boards"], priceLow: 300, priceHigh: 600, tier: 3, phase: 3, priority: 8,
    qty: 1, tags: ["vehicles","evacuation"], group: "vehicle-kit", level: "premium", excludes: ["vehicle-atlas"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "food-freeze-dried", category: "Food", name: "Freeze-dried long-term food",
    spec: "25-year shelf-life freeze-dried meals, about 2,000 kcal per person-day; no rotation needed, just add hot water",
    models: ["Mountain House buckets", "Augason Farms 30-day kit"], priceLow: 700, priceHigh: 1100, tier: 4, phase: 2, priority: 1,
    qty: "freeze_dried_units", tags: [], group: "food", level: "premium", notes: "Priced per 1-person, 30-day supply",
  },
  // ---------------- Luxury track ----------------
  {
    id: "raw-land-cabin", stage: "far", category: "Evacuation", name: "Small cabin or insulated shed on your land",
    spec: "Prefab shed or tiny cabin on piers with a rain-catchment barrel and a bucket-toilet corner; check local zoning and permits first",
    models: ["Local shed builder or prefab kit"], priceLow: 8000, priceHigh: 25000, tier: 4, phase: 3, priority: 20,
    qty: 1, tags: ["raw_land"], notes: "Luxury option; no Buy link",
  },
  // ---------------- Phase 3: comfort, solar, comms ----------------
  {
    id: "solar-panel", stage: "far", category: "Power", name: "Portable solar panel",
    spec: "200–400 W folding panel matched to your power station's input (voltage/connector)",
    models: ["EcoFlow 220W bifacial", "Jackery SolarSaga 200W"], priceLow: 300, priceHigh: 650, tier: 3, phase: 3, priority: 2,
    qty: 1, tags: ["!owns_solar"],
  },
  {
    id: "power-station-house", stage: "w2", category: "Power", name: "Portable power station (quiet hours)",
    spec: "1–2 kWh LiFePO4, pure sine wave; covers overnight fridge/phone/CPAP loads so the generator can be off",
    models: ["EcoFlow DELTA 2", "Jackery Explorer 1000 v2"], priceLow: 400, priceHigh: 900, tier: 3, phase: 3, priority: 1,
    qty: 1, tags: ["house_or_townhouse", "!owns_solar"], group: "battery-house", level: "standard",
  },
  {
    id: "gmrs", stage: "w2", category: "Communications", name: "GMRS/FRS handheld radios",
    spec: "Pair of FRS (license-free) or GMRS radios (FCC license, no exam) for neighborhood/family comms",
    models: ["Midland GXT1000VP4", "Motorola Talkabout T470"], priceLow: 60, priceHigh: 150, tier: 2, phase: 3, priority: 3,
    qty: 1, tags: [], group: "two-way", level: "standard",
  },
  {
    id: "docs-pouch", category: "Documents", name: "Fire/water-resistant document pouch",
    spec: "Fire- and water-resistant pouch or small safe for copies of IDs, insurance, prescriptions list",
    models: ["SentrySafe document bag", "ROLOWAY fireproof pouch"], priceLow: 20, priceHigh: 60, tier: 1, phase: 3, priority: 5, qty: 1, tags: [],
  },
  {
    id: "morale-kit", category: "Kids", name: "Kids comfort & activity kit",
    spec: "Cards, coloring, books, small toys, glow sticks; kept in a labeled bin",
    models: ["Any — rotate favorites"], priceLow: 20, priceHigh: 50, tier: 1, phase: 3, priority: 6, qty: 1, tags: ["children"],
  },
  // ---------------- Basics (owner decision 2026-12-06; sources and open questions in docs/FACTCHECK.md BASIC-1 to BASIC-5) ----------------
  {
    id: "can-opener", stage: "d3", category: "Food", name: "Manual can opener",
    spec: "Hand-operated (no electricity), with a smooth-cut or side-cut wheel; keep it with your food supply",
    models: ["OXO Good Grips can opener", "Swing-A-Way portable can opener"], priceLow: 10, priceHigh: 20, tier: 1, phase: 2, priority: 12, qty: 1, tags: [],
  },
  {
    id: "trash-bags", stage: "d3", category: "Sanitation", name: "Heavy-duty trash bags and ties",
    spec: "Contractor-grade bags (3 mil or thicker) and zip ties; used with the bucket toilet and to keep waste sealed until pickup resumes",
    models: ["Any contractor bags", "Any heavy-duty trash bags"], priceLow: 8, priceHigh: 20, tier: 1, phase: 2, priority: 12, qty: 1, tags: [],
  },
  {
    id: "hygiene-kit", stage: "d3", category: "Sanitation", name: "Hygiene and period supplies",
    spec: "Toilet paper, soap, hand sanitizer, toothbrushes and toothpaste, moist towelettes, and pads, tampons or other period products for anyone who uses them",
    models: ["Any store brand"], priceLow: 20, priceHigh: 50, tier: 1, phase: 2, priority: 13, qty: 1, tags: [],
  },
  {
    id: "multitool", stage: "w2", category: "Comfort", name: "Multi-tool",
    spec: "A multi-tool with pliers",
    models: ["Leatherman Wingman","Gerber Suspension multi-tool"], priceLow: 25, priceHigh: 70, tier: 1, phase: 3, priority: 7,
    qty: 1, tags: [], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "adjustable-wrench", stage: "w2", category: "Comfort", name: "Adjustable wrench",
    spec: "An adjustable wrench for the utility shutoffs your plan names. Not the same as the gas and water shutoff wrench",
    models: ["Any adjustable wrench"], priceLow: 10, priceHigh: 25, tier: 1, phase: 3, priority: 7,
    qty: 1, tags: [], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "tape-roll", stage: "w2", category: "Storm", name: "Duct tape",
    spec: "A roll of duct tape; covers a broken window or a leak",
    models: ["Gorilla tape"], priceLow: 5, priceHigh: 12, tier: 1, phase: 3, priority: 8,
    qty: 1, tags: [], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "plastic-sheeting", stage: "w2", category: "Storm", name: "Heavy plastic sheeting",
    spec: "Heavy plastic sheeting; covers a broken window or a leak, or seals a room if officials tell you to shelter in place. Cut it with the shears in your first aid kit",
    models: ["6-mil plastic sheeting"], priceLow: 10, priceHigh: 25, tier: 1, phase: 3, priority: 8,
    qty: 1, tags: [], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "pet-bowls", category: "Pets", name: "Pet bowls and waste bags",
    spec: "Collapsible bowls and waste bags for the household's pets",
    models: ["Kurgo collapsible bowls"], priceLow: 10, priceHigh: 25, tier: 1, phase: 2, priority: 15,
    qty: 1, tags: ["pets"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "pet-leash", category: "Pets", name: "Spare leash or harness",
    spec: "A spare leash or harness for each pet",
    models: ["Any leash or harness"], priceLow: 10, priceHigh: 30, tier: 1, phase: 2, priority: 15,
    qty: "pets", tags: ["pets"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "pet-carrier", category: "Pets", name: "Crate or carrier",
    spec: "A crate or carrier for each pet",
    models: ["Any airline-style carrier"], priceLow: 20, priceHigh: 80, tier: 1, phase: 2, priority: 15,
    qty: "pets", tags: ["pets"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "go-bag", category: "Evacuation", name: "Go-bag backpack",
    spec: "30–40 L pack for each adult",
    models: ["Osprey Daylite", "REI Ruckpack 40"], priceLow: 40, priceHigh: 120, tier: 1, phase: 3, priority: 7, qty: "adults", tags: ["evacuation"], group: "go-bag", level: "standard",
  },
  {
    id: "kids-pack", category: "Evacuation", name: "Child's go-bag (small backpack)",
    spec: `A small backpack sized for a child, packed with an ID card, snacks, water and a comfort item. One for each child older than ${SMALL_CHILD_MAX_AGE}; for a younger child an adult carries their supplies`,
    models: ["Any small child's backpack"], priceLow: 15, priceHigh: 40, tier: 1, phase: 3, priority: 7,
    qty: "child_packs", tags: ["evacuation", "children"], reviewedAt: UNREVIEWED,
    notes: "Added in PR U (owner decision). Quantity: one per child older than SMALL_CHILD_MAX_AGE (lib/rules/constants.ts); a younger child's supplies go in an adult's bag. Estimate, not reviewed.",
  },
  {
    id: "vehicle-triangles", category: "Evacuation", name: "Reflective triangles",
    spec: "Reflective warning triangles for the car",
    models: ["Any reflective warning triangles"], priceLow: 10, priceHigh: 25, tier: 1, phase: 3, priority: 8,
    qty: 1, tags: ["vehicles","evacuation"], group: "vehicle-kit", level: "standard", excludes: ["vehicle-cargo-box"], notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "camp-tent", stage: "w2", category: "Evacuation", name: "Tent",
    spec: "A tent sized for your household (3-season, or 4-season for winter)",
    models: ["Coleman Skydome 6","REI Base Camp 6"], priceLow: 120, priceHigh: 350, tier: 2, phase: 3, priority: 9,
    qty: 1, tags: ["raw_land"], group: "shelter", level: "standard", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "tent-tarps", stage: "w2", category: "Evacuation", name: "Heavy tarps",
    spec: "Two heavy tarps to go with the tent",
    models: ["Any heavy-duty poly tarps"], priceLow: 20, priceHigh: 50, tier: 2, phase: 3, priority: 10,
    qty: 1, tags: ["raw_land"], bundle: true, requiresGroup: "shelter", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },
  {
    id: "tent-paracord", stage: "w2", category: "Evacuation", name: "Paracord",
    spec: "Paracord to rig the tarps",
    models: ["Any paracord"], priceLow: 8, priceHigh: 20, tier: 2, phase: 3, priority: 10,
    qty: 1, tags: ["raw_land"], bundle: true, requiresGroup: "shelter", notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "raw-land-water", stage: "w2", category: "Evacuation", name: "Water transport for off-grid site",
    spec: "2–4 collapsible or rigid 5–7 gal containers dedicated to the vehicle/land site",
    models: ["Reliance Aqua-Tainer 7 gal", "Scepter 5 gal"], priceLow: 40, priceHigh: 90, tier: 1, phase: 3, priority: 10, qty: 1, tags: ["raw_land"],
  },
  // ---------------- Basic kit items from the Ready.gov "Build a kit" list (PR M). Prices are estimates, not reviewed. ----------------
  {
    id: "smoke-alarm", stage: "d3", category: "Life safety", name: "Smoke alarms",
    spec: "Smoke alarms, or smoke and CO combination alarms. Put them where the official guidance says (U.S. Fire Administration, linked in your plan's Day 0 section)",
    models: ["Any smoke alarm or smoke and CO combination alarm"], priceLow: 15, priceHigh: 60, tier: 1, phase: 1, priority: 3,
    qty: 1, tags: [], reviewedAt: UNREVIEWED,
    notes: "Quantity is 1 (a pack) on purpose: the right count depends on bedrooms and levels, which the questionnaire does not ask. Placement is by the linked official guidance.",
  },
  {
    id: "whistle", stage: "d3", category: "Communications", name: "Emergency whistle",
    spec: "A loud whistle to signal for help, one for each person; keep it on the go-bag or a lanyard",
    models: ["Any emergency whistle"], priceLow: 5, priceHigh: 15, tier: 1, phase: 1, priority: 15,
    qty: "people", tags: [], reviewedAt: UNREVIEWED,
  },
  {
    id: "mylar-blankets", stage: "d3", category: "Heat", name: "Emergency (mylar) blankets",
    spec: "Foil emergency blankets, one for each person; light, cheap and small enough for a go-bag or the car",
    models: ["Any emergency mylar blankets"], priceLow: 8, priceHigh: 20, tier: 1, phase: 3, priority: 11,
    qty: "people", tags: [], reviewedAt: UNREVIEWED,
  },
  {
    id: "charging-cables", stage: "d3", category: "Communications", name: "Spare phone charging cables",
    spec: "A spare charging cable for each type of phone you use",
    models: ["Any phone charging cables"], priceLow: 8, priceHigh: 20, tier: 1, phase: 3, priority: 12,
    qty: 1, tags: [], reviewedAt: UNREVIEWED,
  },
  {
    id: "car-charger", stage: "d3", category: "Communications", name: "Car phone charger",
    spec: "A car charger for your phone",
    models: ["Any car phone charger"], priceLow: 8, priceHigh: 20, tier: 1, phase: 3, priority: 12,
    qty: 1, tags: ["vehicles"], reviewedAt: UNREVIEWED, notes: "Split from a bundled item; the price is an estimate and the sum of the parts stays within the old range. Not re-reviewed.",
  },

  {
    id: "paper-maps", stage: "d3", category: "Evacuation", name: "Local paper maps",
    spec: "Paper maps of your area and the routes out of it, kept where you can grab them. If you have a vehicle, your vehicle kit already includes one",
    models: ["Any local road map or atlas"], priceLow: 5, priceHigh: 25, tier: 1, phase: 3, priority: 13,
    qty: 1, tags: ["!vehicles"], reviewedAt: UNREVIEWED,
  },
  {
    id: "fire-starter", stage: "w2", category: "Comfort", name: "Waterproof matches or lighter",
    spec: "Waterproof matches, or a lighter, in a waterproof container, kept in your kit. For outdoor use only",
    models: ["Any waterproof matches or lighter with a waterproof case"], priceLow: 8, priceHigh: 20, tier: 1, phase: 3, priority: 14,
    qty: 1, tags: [], reviewedAt: UNREVIEWED,
  },
  {
    id: "reference-booklet", stage: "w2", category: "First aid", name: "Printed emergency reference booklet, paper and pencil",
    spec: "A printed first-aid and emergency reference booklet, plus paper and a pencil for notes, so you can use them with no power or signal",
    models: ["Any first-aid and emergency guide booklet"], priceLow: 10, priceHigh: 30, tier: 1, phase: 3, priority: 15,
    qty: 1, tags: [], reviewedAt: UNREVIEWED,
  },
  {
    id: "mess-kit", stage: "w2", category: "Food", name: "Mess kit or paper plates, cups and utensils",
    spec: "A mess kit for each person, or paper plates, cups and utensils",
    models: ["Any mess kit"], priceLow: 10, priceHigh: 25, tier: 1, phase: 3, priority: 16,
    qty: "people", tags: [], reviewedAt: UNREVIEWED,
  },
  // ---------------- Premium and professionally installed items (PR O). Prices are estimates, not reviewed. ----------------
  {
    id: "starlink-mini", stage: "far", category: "Communications", name: "Backup satellite internet (Starlink Mini)",
    spec: "A compact satellite internet dish for a laptop or phone hotspot when home internet is down. Needs a clear view of the sky and a monthly service plan, and runs from a power station (see your power section)",
    models: ["Starlink Mini"], priceLow: 250, priceHigh: 500, tier: 3, phase: 3, priority: 17,
    qty: 1, tags: [], reviewedAt: UNREVIEWED,
    notes: "Standalone premium item (no slot), shown from the $1,500 tier up. The monthly service plan is extra and varies by plan (estimate: about $30 to $120 a month; check the maker's site). No affiliate program known, so the Buy button is a plain search with no commission; paste the maker's own page in the Buy link field if you prefer it.",
  },
  {
    id: "mesh-radios", stage: "far", category: "Communications", name: "Mesh text radios (Meshtastic-compatible)",
    spec: "Small battery radios that pass short text messages between each other with no cell service, so neighbors or household members can text across a neighborhood. Set them up and charge them before you need them; range varies with terrain and buildings",
    models: ["Any Meshtastic-compatible radio"], priceLow: 40, priceHigh: 120, tier: 3, phase: 3, priority: 18,
    qty: 1, tags: [], reviewedAt: UNREVIEWED,
    notes: "Standalone premium item (no slot). The Neighbors section links to it from the shop (PR Q), not with a Buy button. Priced per radio; you need at least two to talk to each other.",
  },
  {
    id: "battery-whole-home", stage: "far", category: "Power", name: "Whole-home battery backup (professionally installed)",
    spec: "A home battery system with an automatic transfer or backup gateway that runs chosen circuits during an outage, installed with permits by a licensed electrician. Never wire it yourself",
    models: ["Tesla Powerwall 3", "Enphase IQ Battery"], priceLow: 10000, priceHigh: 20000, tier: 4, phase: 3, priority: 19,
    qty: 1, tags: ["house_or_townhouse", "!owns_generator", "!owns_standby", "!recommend_generator"],
    excludes: ["fuel-cans", "fuel-stabilizer", "generator-cord", "gen-extension-cord", "propane-20", "generator-inlet", "panel-interlock"], reviewedAt: UNREVIEWED,
    notes: "Standalone premium alternative to the whole-home standby generator. Shown to houses and townhouses that do not own a portable or standby generator and are not already recommended one (so the plan never sells two whole-home backup systems). A slot cannot hold two items at the same level, so it is not inside the generator slot. Range includes typical installation; not reviewed.",
  },
  {
    id: "seismic-gas-valve", stage: "w2", category: "Earthquake", name: "Automatic seismic gas shutoff valve (professionally installed)",
    spec: "A valve on your gas line that shuts the gas off by itself when it senses strong shaking, installed by a licensed plumber (ask your gas utility what it allows). If you own your home (renters: ask your landlord). Only the utility turns gas back on. Ask your insurer whether it affects your policy",
    models: ["Any certified earthquake gas shutoff valve"], priceLow: 250, priceHigh: 750, tier: 2, phase: 1, priority: 3,
    qty: 1, tags: ["earthquake", "house_or_townhouse"], optional: true, reviewedAt: UNREVIEWED,
    notes: "Optional extra (PR U): an extra precaution, not in the default list, total or progress. Shown in earthquake-risk ZIPs for houses and townhouses (the questionnaire does not ask whether you own or rent). Range includes typical installation (estimate from consumer sites).",
  },
  {
    id: "leak-shutoff-valve", stage: "w2", category: "Water", name: "Smart water-leak shutoff valve (professionally installed)",
    spec: "A valve on your main water line that shuts the water off when its sensors detect a leak, installed by a licensed plumber. If you own your home (renters: ask your landlord)",
    models: ["Any smart water shutoff valve"], priceLow: 400, priceHigh: 1000, tier: 3, phase: 3, priority: 21,
    qty: 1, tags: ["house_or_townhouse"], reviewedAt: UNREVIEWED,
    notes: "Houses and townhouses only (the questionnaire does not ask whether you own or rent). Range includes typical installation; not reviewed.",
  },
  {
    id: "ups-router", stage: "w2", category: "Power", name: "Small battery backup (UPS) for the modem and router",
    spec: "A small uninterruptible power supply that keeps your modem and router on through a short outage. Check that its rating covers the modem and router together (their labels list the watts)",
    models: ["Any small UPS for a modem and router"], priceLow: 60, priceHigh: 150, tier: 2, phase: 3, priority: 22,
    qty: 1, tags: [], reviewedAt: UNREVIEWED,
    notes: "For a modem and router only. Not a generator and not for medical devices.",
  },
];

export const SEED_CATALOG: CatalogItem[] = seed.map((s) => ({
  stage: "d3",
  essential: false,
  notes: "",
  reviewedAt: R,
  ...s,
  affiliateUrl: null,
  active: true,
}));
