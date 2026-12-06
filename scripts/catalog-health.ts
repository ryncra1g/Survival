/**
 * Catalog health: items due for a price/link re-check (over 90 days) and dead links.
 *   npm run catalog-health              (reads the seed catalog)
 *   npm run catalog-health -- --live    (reads the live catalog through the configured store: the same env as the app)
 * Checks: every official link in lib/zip/resources.ts and each item's own non-Amazon affiliate URL. Amazon search links are
 * not fetched. 404 and 410 are dead; other failures are listed as "could not confirm". Exit code 1 only when something is dead or hidden.
 */
import { isAmazon } from "@/lib/affiliate";
import { itemLinksToCheck, reviewReport, REVIEW_DUE_DAYS } from "@/lib/catalog/health";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { ALL_OFFICIAL_LINKS } from "@/lib/zip/resources";

async function status(url: string): Promise<number | string> {
  const opt = { redirect: "follow" as const, signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "Mozilla/5.0 (catalog-health)" } };
  try {
    let r = await fetch(url, { method: "HEAD", ...opt });
    if (r.status >= 400) r = await fetch(url, opt);
    return r.status;
  } catch (e) {
    return String(e).slice(0, 60);
  }
}

async function main() {
  const live = process.argv.includes("--live");
  const items = live ? await (await import("@/lib/server/store")).store.listCatalog() : SEED_CATALOG;
  const today = new Date().toISOString().slice(0, 10);
  const rep = reviewReport(items, today, DEFAULT_CONSTANTS.catalog.staleAfterDays);
  console.log(`Catalog (${live ? "live" : "seed"}): ${rep.checked} active items. Due for a re-check (over ${REVIEW_DUE_DAYS} days): ${rep.due.length}. Hidden from new plans (over ${DEFAULT_CONSTANTS.catalog.staleAfterDays} days): ${rep.hidden.length}.`);
  if (rep.due.length) console.log("  due:", rep.due.join(", "));
  if (rep.hidden.length) console.log("  hidden:", rep.hidden.join(", "));

  const raw = ALL_OFFICIAL_LINKS as unknown as Array<string | { url: string }>;
  const links = [
    ...[...new Set(raw.map((l) => (typeof l === "string" ? l : l.url)))].map((url) => ({ id: "official", url })),
    ...itemLinksToCheck(items, isAmazon),
  ];
  let dead = 0;
  await Promise.all(links.map(async (l) => {
    const s = await status(l.url);
    if (s === 404 || s === 410) { dead++; console.log(`DEAD ${s} ${l.id} ${l.url}`); }
    else if (typeof s === "string" || s >= 400) console.log(`could not confirm (${s}) ${l.id} ${l.url}`);
  }));
  console.log(`Links checked: ${links.length}. Dead: ${dead}.`);
  if (dead || rep.hidden.length) process.exitCode = 1;
}
void main();
