import { describe, expect, it } from "vitest";
import type { Answers } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { buildDraft } from "@/lib/plan/build";
import { allowedTokensFor, HEALTH_FACT, safeFacts, writerPayload } from "@/lib/llm/writer";
import { computePlan } from "@/lib/rules/engine";
import { needsHealthConsent } from "@/lib/legal";
import { PERSONAS } from "./fixtures/personas";
import { PRINT_HOUSEHOLDS } from "./fixtures/largest";
import { SAMPLE_HOUSEHOLD } from "./fixtures/households";
import { TEST_CONSTANTS, TEST_NOW } from "./helpers/build";

/** Owner decision (2026-11-30): no health answer (prescriptions, powered medical devices, limited mobility) reaches the AI model. */
const payloadFor = (a: Answers) => {
  const cp = computePlan(a, TEST_CONSTANTS, SEED_CATALOG, TEST_NOW);
  const draft = buildDraft(cp, TEST_CONSTANTS);
  const allowed = Object.fromEntries(draft.sections.map((s) => [s.id, allowedTokensFor(s.summaryTemplate, draft.tokens)]));
  return writerPayload(cp, draft, draft.sections.map((s) => s.id), allowed);
};
const NO_HEALTH = { hasPrescriptions: false, poweredDevices: [] as Answers["poweredDevices"], elderlyOrMobility: false };
const ALL_HEALTH = { hasPrescriptions: true, poweredDevices: ["cpap", "oxygen", "nebulizer", "other"] as Answers["poweredDevices"], elderlyOrMobility: true };
const households: [string, Answers][] = [...PERSONAS.map((p) => [p.name, p.a as Answers] as [string, Answers]), ...PRINT_HOUSEHOLDS.map(([n, a]) => [n, a as Answers] as [string, Answers]), ["every health answer", { ...SAMPLE_HOUSEHOLD, ...ALL_HEALTH } as Answers]];

describe("health answers and the AI model", () => {
  it("the facts filter drops anything about health", () => {
    expect(safeFacts(["Someone takes daily prescriptions", "Someone has first aid training", "A CPAP user", "Limited mobility", "Backup power today: none"])).toEqual(["Someone has first aid training", "Backup power today: none"]);
    expect(HEALTH_FACT.test("Home type: house")).toBe(false);
  });

  it("for every persona and household, the input sent to the model is the same with and without the health answers", () => {
    let withHealth = 0;
    for (const [name, a] of households) {
      if (needsHealthConsent(a)) withHealth++;
      expect(payloadFor(a), name).toEqual(payloadFor({ ...a, ...NO_HEALTH }));
    }
    expect(withHealth).toBeGreaterThan(2); // the personas with health answers are covered
  }, 300_000);

  it("no section fact or household line mentions a health answer, for any persona", () => {
    for (const [name, a] of households) {
      const p = payloadFor({ ...a, ...ALL_HEALTH });
      for (const line of [...p.household, ...p.sections.flatMap((s) => s.facts)]) expect(line, `${name}: ${line}`).not.toMatch(HEALTH_FACT);
    }
  }, 300_000);
});
