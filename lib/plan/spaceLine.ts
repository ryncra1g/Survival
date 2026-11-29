import type { Overview } from "./document";

const gal = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}`;
const things = (containers: number, buckets: number) =>
  [containers ? `${containers} water ${containers === 1 ? "container" : "containers"}` : "", buckets ? `${buckets} food ${buckets === 1 ? "bucket" : "buckets"}` : ""].filter(Boolean).join(" and ");

/**
 * The space line, counts first and cubic feet second (the counts come from the rules; the conversion is FACTCHECK SPACE-1):
 * "About 8 water containers of 7 gallons each and 3 food buckets (about 9.2 cubic feet). Your 3-day kit: 2 water containers and 1 food bucket."
 */
export function spaceLine(sp: NonNullable<Overview["space"]>): string {
  // Plans saved before the counts existed have only the cubic feet.
  if (sp.containers === undefined || sp.buckets === undefined) return `Your water and food buckets need about ${sp.fullCuFt} cubic feet in all. Your 3-day kit needs about ${sp.kitCuFt}.`;
  const s = { ...sp, containers: sp.containers, buckets: sp.buckets, containerGal: sp.containerGal ?? 0, kitContainers: sp.kitContainers ?? 0, kitBuckets: sp.kitBuckets ?? 0 };
  const each = s.containers ? ` of ${gal(s.containerGal)} gallons each` : "";
  const whole = s.containers && s.buckets ? `${things(s.containers, 0)}${each} and ${things(0, s.buckets)}` : `${things(s.containers, s.buckets)}${each}`;
  const kit = things(s.kitContainers, s.kitBuckets) || "a few small items";
  return `About ${whole || "no water containers or buckets"} (about ${s.fullCuFt} cubic feet). Your 3-day kit: ${kit}.`;
}
