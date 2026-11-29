import { DEFAULT_ANSWERS, type Answers } from "@/lib/answers/schema";

/**
 * The base household and the single-answer variants used by tests/pathways.test.ts and by the pathway map
 * (scripts/pathway-map.ts → docs/PATHWAY_MAP.md). One list, so the map and the tests can't drift apart.
 */
export const PATHWAY_BASE: Answers = {
  ...DEFAULT_ANSWERS,
  zip: "11746",
  homeType: "house",
  hasYard: false,
  hasGarage: false,
  storage: ["closets"],
  vehicleFuels: ["gas"],
  approach: "family_friends",
  evacuation: { destination: "friends_family", distanceMiles: 120 },
};

// ------------------------------------------------------------------ 1. every answer matters
export const VARIANTS: [string, Partial<Answers>][] = [
  ["scenario 72h", { scenarioDays: 3 }], ["scenario 30d", { scenarioDays: 30 }], ["scenario 90d", { scenarioDays: 90 }],
  ["more adults", { adults: 4 }], ["a child", { childrenAges: [8] }], ["elderly/mobility", { elderlyOrMobility: true }],
  ["diapers", { childrenAges: [1], toddlerNeeds: ["diapers"] }], ["formula", { childrenAges: [0], toddlerNeeds: ["formula"] }], ["toddler milk", { childrenAges: [2], toddlerNeeds: ["milk"] }],
  ["dog", { pets: [{ type: "dog", count: 1, size: "large", specialDiet: false, medications: false }] }],
  ["cat", { pets: [{ type: "cat", count: 1, size: "small", specialDiet: false, medications: false }] }],
  ["other pet", { pets: [{ type: "other", count: 1, size: "small", specialDiet: false, medications: false }] }],
  ["pet special diet", { pets: [{ type: "dog", count: 1, size: "small", specialDiet: true, medications: false }] }],
  ["pet medication", { pets: [{ type: "dog", count: 1, size: "small", specialDiet: false, medications: true }] }],
  ["prescriptions", { hasPrescriptions: true }], ["CPAP", { poweredDevices: ["cpap"] }], ["oxygen", { poweredDevices: ["oxygen"] }], ["nebulizer", { poweredDevices: ["nebulizer"] }],
  ["townhouse", { homeType: "townhouse" }], ["apartment", { homeType: "apartment" }], ["1 floor", { floors: 1 }], ["4 floors", { floors: 4 }],
  ["basement", { hasBasement: true }], ["garage", { hasGarage: true }], ["yard", { hasYard: true }], ["shed (not for supplies)", { hasShed: true }],
  ["oil heat", { heatSources: ["oil"] }], ["propane heat", { heatSources: ["propane"] }], ["electric heat", { heatSources: ["electric"] }], ["wood heat", { heatSources: ["wood"] }],
  ["electric stove", { cooking: "electric" }], ["induction stove", { cooking: "induction" }],
  ["well", { waterSource: "well" }], ["household filter", { waterFilter: "household", scenarioDays: 30 }], ["personal filter", { waterFilter: "personal" }], ["both filters", { waterFilter: "both", scenarioDays: 30 }],
  ["portable generator", { backupPower: "portable_generator" }], ["standby generator", { backupPower: "standby_generator" }], ["solar + battery", { backupPower: "solar_battery" }],
  ["no vehicle", { vehicleFuels: [] }], ["diesel", { vehicleFuels: ["diesel"] }], ["EV", { vehicleFuels: ["ev"] }], ["hybrid", { vehicleFuels: ["hybrid"] }], ["plug-in hybrid", { vehicleFuels: ["phev"] }], ["bike", { bike: true }], ["two gas cars", { vehicleFuels: ["gas", "gas"] }],
  ["storage garage", { hasGarage: true, storage: ["garage"] }], ["storage basement", { hasBasement: true, storage: ["basement"] }], ["storage shed", { hasShed: true, storage: ["shed"] }],
  ["storage other indoor", { storage: ["other_indoor"] }], ["storage limited", { storage: ["limited"] }], ["no suitable storage", { storage: ["none"] }],
  ["approach: stay home", { approach: "stay_home" }], ["approach: another property", { approach: "another_property" }], ["approach: hotel or shelter", { approach: "hotel_shelter" }], ["approach: not sure", { approach: "not_sure" }],
  ["go to: second property", { evacuation: { destination: "second_property", distanceMiles: 120 } }], ["go to: raw land", { evacuation: { destination: "raw_land", distanceMiles: 120 }, rawLand: true, rawLandPermission: true }],
  ["go to: hotel", { evacuation: { destination: "hotel", distanceMiles: 120 } }], ["go to: public shelter", { evacuation: { destination: "public_shelter" } }], ["go to: not sure", { evacuation: { destination: "not_sure" } }],
  ["far fallback", { evacuation: { destination: "friends_family", distanceMiles: 500 } }],
  ["budget <$500", { budget: "under_500" }], ["budget $5k+ (old answer)", { budget: "5000_plus" }], ["spending essential", { spending: "essential" }], ["spending premium", { spending: "premium" }],
  ["owns a radio", { ownedItems: ["radio"] }], ["short on space", { shortOnSpace: true }],
  ["places: friend or relative", { places: ["friends_family"], evacuation: { destination: "friends_family", distanceMiles: 25 } }],
  ["places: another home I own", { places: ["second_property"], evacuation: { destination: "second_property", distanceMiles: 120 } }],
  ["places: hotel or motel", { places: ["hotel"], evacuation: { destination: "hotel", distanceMiles: 25 } }],
  ["places: friend and hotel, hotel first", { places: ["friends_family", "hotel"], firstPlace: "hotel", evacuation: { destination: "hotel", distanceMiles: 25 } }],
  ["places: not sure yet", { places: ["not_sure"] }],
  ["no vehicle, ride from family or friends", { vehicleFuels: [], noVehicle: true, rideWithoutCar: "family_friends" }],
  ["no vehicle, public transit", { vehicleFuels: [], noVehicle: true, rideWithoutCar: "transit" }],
  ["pets, checked at each place", { pets: [{ type: "dog", count: 1, size: "medium", specialDiet: false, medications: false }], places: ["friends_family", "hotel"], firstPlace: "hotel", evacuation: { destination: "hotel", distanceMiles: 25 } }],
  ["far place ~250 mi", { places: ["friends_family"], evacuation: { destination: "friends_family", distanceMiles: 250 } }],
  ["raw land add-on", { rawLand: true, rawLandPermission: true }], ["has one of the CO alarms", { haveAmounts: { "co-alarm": 1 } }], ["has 7 days of food", { haveAmounts: { food: 7 } }],
  ["knows first aid", { skills: ["first_aid"] }], ["knows camping", { skills: ["camping"], scenarioDays: 30 }], ["handy with tools", { skills: ["tools"] }],
  ["hurricane zone (Miami)", { zip: "33101" }], ["earthquake zone (Seattle)", { zip: "98115" }], ["wildfire + heat (Phoenix)", { zip: "85008" }], ["tornado + winter (Minnesota)", { zip: "56701" }],
];

