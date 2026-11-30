import { SAMPLE_HOUSEHOLD, at } from "./households";
import type { Answers } from "@/lib/answers/schema";

/**
 * The households the print and email limits are measured on (PR 7): the sample, one person, and the largest we plan for
 * (6 adults, 7 children, pets, powered devices, a well, three kinds of vehicle).
 */
export const SOLO: Answers = { ...SAMPLE_HOUSEHOLD, adults: 1, childrenAges: [], toddlerNeeds: [], pets: [] };
export const LARGEST: Answers = at({
  ...SAMPLE_HOUSEHOLD,
  adults: 6,
  childrenAges: [0, 1, 2, 5, 9, 12, 15],
  toddlerNeeds: ["diapers", "formula", "milk"],
  pets: [
    { type: "dog", count: 2, size: "large", specialDiet: true, medications: true },
    { type: "cat", count: 3, size: "small", specialDiet: false, medications: true },
  ],
  poweredDevices: ["cpap", "oxygen"],
  hasPrescriptions: true,
  waterSource: "well",
  vehicleFuels: ["gas", "ev", "diesel"],
  budget: "5000_plus",
});
export const PRINT_HOUSEHOLDS: [string, Answers][] = [["sample", SAMPLE_HOUSEHOLD], ["solo", SOLO], ["largest", LARGEST]];
