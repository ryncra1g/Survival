import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { AnswersSchema, firstPlaceOf, rawLandUnconfirmed, syncEvac, usesRawLand, type Answers } from "@/lib/answers/schema";
import { LEAVE_TEXT } from "@/lib/plan/leaveText";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { documentStrings, lintDocument } from "@/lib/safety/linter";
import { PATHWAY_BASE as BASE } from "./fixtures/pathwayVariants";
import { PERSONAS } from "./fixtures/personas";
import { buildPlan } from "./helpers/build";

/** PR 6: the Leaving home chapter, the places question, and the raw-land add-on. */
const A = (patch: Partial<Answers>) => ({ ...BASE, ...patch }) as Answers;
const FACTCHECK = fs.readFileSync("docs/FACTCHECK.md", "utf8");
const dog = { type: "dog" as const, count: 1, size: "medium" as const, specialDiet: false, medications: false };
const steps = (d: PlanDocument, id: string) => (d.sections.find((s) => s.id === id)?.blocks ?? []).filter((b): b is Extract<Block, { type: "checklist" }> => b.type === "checklist").flatMap((b) => b.items.map((i) => i.text));
const hotelAndFriend: Partial<Answers> = { places: ["friends_family", "hotel"], firstPlace: "hotel", evacuation: { destination: "hotel", distanceMiles: 25 } };

describe("the Leaving home chapter is in every plan", () => {
  it("every household gets it: per-person list, documents and medicine reminders, and a public shelter backup with the Red Cross finder", async () => {
    for (const a of [BASE, ...PERSONAS.map((p) => p.a)]) {
      const d = (await buildPlan(a)).document;
      const t = steps(d, "leaving-home");
      expect(t).toContain(LEAVE_TEXT.perPerson);
      expect(t).toContain(LEAVE_TEXT.docs);
      expect(t).toContain(LEAVE_TEXT.shelter);
      const shelter = d.sections.find((s) => s.id === "leaving-home")!.blocks.flatMap((b) => (b.type === "checklist" ? b.items : [])).find((i) => i.text === LEAVE_TEXT.shelter)!;
      expect(shelter.link?.url).toContain("redcross.org");
      expect(lintDocument(d)).toEqual([]);
    }
  }, 120_000);

  it("car packing only with a vehicle; the ride question's answer picks the no-vehicle step", async () => {
    expect(steps((await buildPlan(A({ vehicleFuels: ["gas"] }))).document, "leaving-home")).toContain(LEAVE_TEXT.car);
    const none = (r?: Answers["rideWithoutCar"]) => buildPlan(A({ vehicleFuels: [], noVehicle: true, rideWithoutCar: r }));
    const t = async (r?: Answers["rideWithoutCar"]) => steps((await none(r)).document, "leaving-home");
    expect(await t("family_friends")).toContain(LEAVE_TEXT.rideFriends);
    expect(await t("transit")).toContain(LEAVE_TEXT.rideTransit);
    expect(await t("not_sure")).toContain(LEAVE_TEXT.rideNotSure);
    expect(await t("transit")).not.toContain(LEAVE_TEXT.car);
    expect(steps((await buildPlan(A({ vehicleFuels: ["gas"], rideWithoutCar: "transit" }))).document, "leaving-home")).not.toContain(LEAVE_TEXT.rideTransit);
  });

  it("is its own chapter next to When you must leave and Getting around", async () => {
    const { groupIntoChapters } = await import("@/lib/plan/chapters");
    const d = (await buildPlan(A({ bike: true }))).document;
    const ch = groupIntoChapters(d.sections).find((c) => c.id === "leaving")!;
    expect(ch.title).toBe("Leaving home");
    expect(ch.items.map((x) => x.id)).toEqual(["leaving-home", "evacuation", "getting-around"]);
  });
});

describe("places you could go", () => {
  it("each place picked gets its own step; hotels and shelters are never grouped in one line", async () => {
    const d = (await buildPlan(A({ ...hotelAndFriend }))).document;
    const t = steps(d, "leaving-home");
    expect(t).toContain(LEAVE_TEXT.friends);
    expect(t).toContain(LEAVE_TEXT.hotel);
    expect(t).not.toContain(LEAVE_TEXT.second);
    // no single sentence anywhere in the plan puts a hotel and a shelter together
    for (const a of [A({ ...hotelAndFriend }), A({ approach: "hotel_shelter", evacuation: { destination: "hotel", distanceMiles: 25 } }), A({ pets: [dog] }), ...PERSONAS.map((p) => p.a)]) {
      const text = documentStrings((await buildPlan(a)).document);
      const both = text.filter((x) => /hotel|motel/i.test(x) && /shelter/i.test(x));
      expect(both, JSON.stringify(a.evacuation)).toEqual([]);
    }
  }, 120_000);

  it("the first choice sets the fuel math; its distance is the one used", async () => {
    const friends = await buildPlan(A({ places: ["friends_family", "hotel"], firstPlace: "friends_family", evacuation: { destination: "friends_family", distanceMiles: 250 } }));
    const hotel = await buildPlan(A({ places: ["friends_family", "hotel"], firstPlace: "hotel", evacuation: { destination: "friends_family", distanceMiles: 25 } }));
    expect(friends.computed.evacuation!.locationType).toBe("friends_family");
    expect(hotel.computed.evacuation!.locationType).toBe("hotel"); // the older fields follow the first choice
    expect(friends.computed.evacuation!.oneWayGalPerVehicle).toBe(10); // 250 miles / 25 mpg
    expect(hotel.computed.evacuation!.oneWayGalPerVehicle).toBe(1); // 25 miles / 25 mpg
    // with no first choice picked, the first place picked is the first choice
    expect(firstPlaceOf({ places: ["hotel", "friends_family"] })).toBe("hotel");
    expect(firstPlaceOf({ places: ["hotel", "friends_family"], firstPlace: "friends_family" })).toBe("friends_family");
  });

  it("pets are checked at each place, and only with pets", async () => {
    const withPets = steps((await buildPlan(A({ ...hotelAndFriend, pets: [dog] }))).document, "leaving-home");
    for (const t of [LEAVE_TEXT.friendsPets, LEAVE_TEXT.hotelPets, LEAVE_TEXT.shelterPets]) expect(withPets).toContain(t);
    const without = steps((await buildPlan(A({ ...hotelAndFriend }))).document, "leaving-home");
    for (const t of [LEAVE_TEXT.friendsPets, LEAVE_TEXT.hotelPets, LEAVE_TEXT.shelterPets]) expect(without).not.toContain(t);
    // a place you didn't pick gets no pet step
    const onlyFriend = steps((await buildPlan(A({ places: ["friends_family"], evacuation: { destination: "friends_family", distanceMiles: 25 }, pets: [dog] }))).document, "leaving-home");
    expect(onlyFriend).not.toContain(LEAVE_TEXT.hotelPets);
  });

  it("'not sure yet' gets the starter list", async () => {
    expect(steps((await buildPlan(A({ places: ["not_sure"] }))).document, "leaving-home")).toContain(LEAVE_TEXT.notSure);
    expect(steps((await buildPlan(A({ ...hotelAndFriend }))).document, "leaving-home")).not.toContain(LEAVE_TEXT.notSure);
  });

  it("the places set the older fields, and old answers (approach and destination only) still work", async () => {
    const parsed = AnswersSchema.parse({ ...A({ ...hotelAndFriend }), approach: "stay_home", evacuation: { destination: "not_sure", distanceMiles: 25 } });
    expect(parsed.approach).toBe("hotel_shelter");
    expect(parsed.evacuation.destination).toBe("hotel");
    expect(syncEvac(parsed)).toEqual(parsed); // idempotent
    // an older plan: no places at all
    const old = AnswersSchema.parse({ ...BASE, approach: "family_friends", evacuation: { destination: "friends_family", distanceMiles: 120 } });
    expect(old.places).toBeUndefined();
    const d = (await buildPlan(old)).document;
    expect(steps(d, "leaving-home")).toContain(LEAVE_TEXT.friends); // mapped from the old destination
    expect(d.sections.some((s) => s.id === "evacuation")).toBe(true);
    const oldShelter = await buildPlan(A({ approach: "hotel_shelter", evacuation: { destination: "public_shelter" } }));
    expect(steps(oldShelter.document, "leaving-home")).toContain(LEAVE_TEXT.shelter);
  });

  it("older raw-land and public-shelter answers give no empty list; raw land is not assumed", async () => {
    const land = (await buildPlan(A({ approach: "another_property", evacuation: { destination: "raw_land", distanceMiles: 120 } }))).document;
    for (const sec of land.sections) for (const b of sec.blocks) if (b.type === "checklist") expect(b.items.length, sec.id).toBeGreaterThan(0);
    expect(steps(land, "leaving-home")).not.toContain(LEAVE_TEXT.land); // not confirmed: no land plan
    expect(steps(land, "leaving-home")).toContain(LEAVE_TEXT.notSure); // it reads as "not sure yet" until confirmed
    expect(JSON.stringify(land)).not.toMatch(/your raw land|Raw-land gear/);
    const shelter = (await buildPlan(A({ approach: "hotel_shelter", evacuation: { destination: "public_shelter" } }))).document;
    expect(steps(shelter, "leaving-home")).not.toContain(LEAVE_TEXT.notSure);
    expect(steps(shelter, "leaving-home")).toContain(LEAVE_TEXT.shelter);
  });

  it("a public shelter is never a choice in the questions", () => {
    const q = fs.readFileSync("components/Questionnaire.tsx", "utf8");
    expect(q).not.toMatch(/PLACE_UI[^}]*public_shelter/s);
    expect(q).toContain("A public shelter is always your backup");
    expect(q).toContain("Most people go tens of miles, not hundreds.");
  });
});

describe("raw land: only land you own or have permission to use", () => {
  const legacy = { approach: "another_property" as const, evacuation: { destination: "raw_land" as const, distanceMiles: 120 } };

  it("needs both ticks; an older 'raw land' answer is not permission, so the add-on stays off until it is ticked", async () => {
    expect(usesRawLand(A({ rawLand: true }))).toBe(false); // no permission tick
    expect(usesRawLand(A({ rawLand: true, rawLandPermission: true }))).toBe(true);
    expect(usesRawLand(A({ rawLandPermission: true }))).toBe(false);
    // path 1: an older answer, not confirmed: off, and the dashboard is told to ask
    expect(usesRawLand(A({ ...legacy }))).toBe(false);
    expect(rawLandUnconfirmed(A({ ...legacy }))).toBe(true);
    const old = await buildPlan(A({ ...legacy }));
    expect(old.computed.tags).not.toContain("raw_land");
    expect(old.computed.budget.slots.some((s) => s.group === "shelter")).toBe(false);
    expect(steps(old.document, "leaving-home")).not.toContain(LEAVE_TEXT.land);
    // path 2: the same household ticks the box: on
    expect(rawLandUnconfirmed(A({ ...legacy, rawLand: true, rawLandPermission: true }))).toBe(false);
    const confirmed = await buildPlan(A({ ...legacy, rawLand: true, rawLandPermission: true }));
    expect(confirmed.computed.tags).toContain("raw_land");
    expect(confirmed.computed.budget.slots.some((s) => s.group === "shelter")).toBe(true);
    expect(steps(confirmed.document, "leaving-home")).toContain(LEAVE_TEXT.land);
    // the add-on's own plan is in Leaving home: a household whose fallback is a friend's home gets no raw-land gear table there
    const friend = await buildPlan(A({ rawLand: true, rawLandPermission: true, places: ["friends_family"], evacuation: { destination: "friends_family", distanceMiles: 25 } }));
    expect(JSON.stringify(friend.document)).not.toMatch(/Raw-land gear|The raw land has no shelter/);
    expect(steps(friend.document, "leaving-home")).toContain(LEAVE_TEXT.land);
    // a new household that never mentioned land
    const without = await buildPlan(A({ rawLand: true }));
    expect(without.computed.tags).not.toContain("raw_land");
    expect(lintDocument(confirmed.document)).toEqual([]);
  });

  it("the add-on never mentions public land: not in the wording, not in the card, not in any plan", async () => {
    expect(Object.values(LEAVE_TEXT).join(" ")).not.toMatch(/public land/i);
    const dash = fs.readFileSync("components/Dashboard.tsx", "utf8");
    const card = dash.slice(dash.indexOf("function RawLandAddOn"), dash.indexOf('/** "I have some of it":'));
    expect(card.length).toBeGreaterThan(500);
    expect(card).not.toMatch(/public land/i);
    expect(card).toContain("You mentioned land with no buildings.");
    const text = documentStrings((await buildPlan(A({ rawLand: true, rawLandPermission: true }))).document).join(" ");
    expect(text).not.toMatch(/public land|camp on public|national forest|BLM|squat/i);
  });
});

describe("no weapons or tactical content, no doses, and every line has a FACTCHECK row", () => {
  it("the chapter's wording", async () => {
    const all = Object.values(LEAVE_TEXT).join("\n");
    expect(all).not.toMatch(/\b(weapon|firearm|gun|ammo|ammunition|tactical|defen[cs]e|armed|stockpile|bug[- ]out|militia)\b/i);
    expect(all).not.toMatch(/\b\d+\s*(mg|ml|mcg|units?|pills?|tablets?)\b/i);
    for (const v of Object.values(LEAVE_TEXT)) {
      const row = FACTCHECK.split("\n").find((l) => /^\| LEAVE-/.test(l) && l.includes(v));
      expect(row, v).toBeTruthy();
      // rows with a source the owner named say "sourced, needs owner review"; the land line has none
      expect(row, v).toContain(v === LEAVE_TEXT.land ? "needs owner fact-check" : "sourced, needs owner review");
    }
  });
});
