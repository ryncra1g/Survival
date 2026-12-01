export const n = (v: number, dp = 0) =>
  v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: dp });
/**
 * Display rounding for every price and total (owner decision): the nearest $100, or the nearest $10 under $100 (never below $10 for a
 * real amount). Display only: the engine's values stay exact. Amounts that are advice, not prices (cash on hand), use usdExact.
 */
export const roundPrice = (v: number) => (v <= 0 ? 0 : v < 100 ? Math.max(10, Math.round(v / 10) * 10) : Math.round(v / 100) * 100);
export const usd = (v: number) => "$" + roundPrice(v).toLocaleString("en-US");
export const usdExact = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
/** A range; both ends under $10 read "under $10" (rounding a $4 item to $10, or to $0, would mislead). */
export const usdRange = (lo: number, hi: number) => (hi > 0 && hi < 10 ? "under $10" : roundPrice(lo) === roundPrice(hi) ? usd(lo) : `${usd(lo)}–${usd(hi)}`);

/** The parts of one list's total: the gear (every pick, price × quantity) and the food and supplies lines that go with it. */
export interface ListTotals { gearLow: number; gearHigh: number; supplies: number }
type Stagelike = { gear?: { low: number; high: number; later?: boolean }[]; totalLow: number; totalHigh: number; suppliesCost?: number };
export function listTotals(s: Stagelike): ListTotals {
  const gear = (s.gear ?? []).filter((g) => !g.later);
  const supplies = s.suppliesCost ?? (s.gear ? Math.max(0, s.totalLow - gear.reduce((t, g) => t + g.low, 0)) : 0);
  return { gearLow: s.totalLow - supplies, gearHigh: s.totalHigh - supplies, supplies };
}
/** The one total for a list, the same everywhere (web, PDF, fridge sheet, email): "gear $3,900–$8,200 + food and supplies about $400". */
export const totalsLine = (t: ListTotals) => `gear ${usdRange(t.gearLow, t.gearHigh)}${t.supplies > 0 ? ` + food and supplies about ${usd(t.supplies)}` : ""}`;
export const range = (lo: number, hi: number, dp = 1) => (lo === hi ? n(lo, dp) : `${n(lo, dp)}–${n(hi, dp)}`);
export const plural = (count: number, one: string, many = one + "s") => `${n(count)} ${count === 1 ? one : many}`;
/** DA-12: "Nov 25, 2026", not "2026-11-25". UTC, so the server and browser agree. */
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
/** Mid-sentence item name: "Carbon monoxide alarm" → "carbon monoxide alarm"; "NOAA weather radio", "AA/AAA battery stock" keep their capitals. */
export const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/** Replace {{token}} placeholders with values. Unknown tokens throw — callers validate first. */
export function fillTokens(text: string, tokens: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key: string) => {
    if (!(key in tokens)) throw new Error(`Unknown token {{${key}}}`);
    return tokens[key];
  });
}

export function tokensIn(text: string): string[] {
  return [...text.matchAll(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g)].map((m) => m[1]);
}
