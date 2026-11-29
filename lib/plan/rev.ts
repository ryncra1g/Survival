/** The live plan's version: how many times the household's changes have rebuilt this plan (0 for a plan never rebuilt). */
export function revOf(plan: { version?: number } | null | undefined): number {
  const r = plan?.version;
  return typeof r === "number" && Number.isInteger(r) && r >= 0 ? r : 0;
}
