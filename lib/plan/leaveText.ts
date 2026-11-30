/**
 * The wording of the "Leaving home" chapter (PR 6). One source: lib/plan/build.ts uses it and tests/leaving.test.ts checks
 * every line has a FACTCHECK row (LEAVE-1 to LEAVE-13, all "needs owner fact-check"). No weapons or tactical content,
 * no medicine doses, and nothing that sends anyone onto public land.
 */
export const LEAVE_TEXT = {
  car: "Keep a list in the glove box of what to load: go-bags, documents, medicines, water, chargers, pet carriers.",
  perPerson: "Give each person a short list: clothes for a few days, a charger, glasses or hearing-aid batteries, and a child's comfort item.",
  docs: "Keep copies of IDs and insurance in one pouch, with photos on your phone, and daily medicines in their original containers. Ask your pharmacist about early refills.",
  shelter: "A public shelter is always your backup. They open only when officials announce them: check county alerts and the American Red Cross shelter finder. Shelters may not have cots or bedding at first: bring bedding and personal items.",
  shelterPets: "Ask your county which shelters take pets. Not all do.",
  friends: "Friend or relative: ask now whether you could stay, for how long and where to meet.",
  second: "Another home you own: check what is there, so you only pack what is missing.",
  hotel: "Hotel or motel: list 2 or 3 in different directions and call ahead.",
  friendsPets: "Ask the friend or relative if your pet is welcome.",
  hotelPets: "Ask each hotel if pets are allowed, and about size limits or fees.",
  notSure: "Not sure yet? Start with two: a friend or relative outside your area, and a hotel or motel in another direction. Note their phone numbers.",
  rideFriends: "Ask whoever will give you a ride to commit now, and agree on a pickup point and a backup ride.",
  rideTransit: "Find out which transit routes run during an evacuation and where you would board, on your transit agency's emergency page.",
  rideNotSure: "Pick one way to leave without a car: a ride from family or friends, or public transit. Then ask them now.",
  land: "Land you own or have permission to use: only land that is yours or whose owner has said yes.",
} as const;

export const PLACE_LABEL = { friends_family: "a friend's or relative's home", second_property: "another home you own", hotel: "a hotel or motel", not_sure: "a place you haven't chosen yet" } as const;
