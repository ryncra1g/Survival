/**
 * Writes the GUIDE- rows (and the guides' "Left out" list) into docs/FACTCHECK.md between two markers, from the guide data, so the
 * "exact text" there is the text on the page. Every row starts "needs owner". Run: npx tsx scripts/guide-factcheck.ts
 * tests/guides.test.ts fails when the file is out of date.
 */
import fs from "node:fs";
import { GUIDES } from "../lib/guides";
import { citedItems } from "../lib/guides/collect";
import { LEFT_OUT } from "../lib/guides/leftOut";

export const START = "<!-- GUIDE-ROWS:START (written by scripts/guide-factcheck.ts; do not edit by hand) -->";
export const END = "<!-- GUIDE-ROWS:END -->";
const cell = (s: string) => s.replace(/\|/g, "\|").replace(/\n/g, " ");

export function guideSection(): string {
  const rows: string[] = [];
  const seen = new Set<string>();
  for (const g of GUIDES)
    for (const c of citedItems(g)) {
      if (!c.row.startsWith("GUIDE-") || seen.has(c.row)) continue;
      seen.add(c.row);
      rows.push(`| ${c.row} | \`${g.file}\` | ${cell(c.text)} | ${cell(c.src ?? "(missing source)")} | needs owner |`);
    }
  const left = LEFT_OUT.map((l) => `- [${l.guide}] ${l.text} Left out: ${l.why}`);
  return [
    START,
    "## Guide pages (/guides): needs owner review",
    "",
    "Every sentence in the guides that carries a safety instruction or a number. New rows are GUIDE-*; text reused from the plan code points at its existing row (WT-12, FD-3 and so on) and is not repeated here. Original wording; official pages are cited, never copied. Status: `needs owner` for every row.",
    "",
    "| ID | File | Exact text | Official source | Status |",
    "|---|---|---|---|---|",
    ...rows,
    "",
    "### Left out of the guides (no official source found)",
    ...left,
    END,
  ].join("\n");
}

if (process.argv[1] && /guide-factcheck/.test(process.argv[1])) {
  const f = "docs/FACTCHECK.md";
  const raw = fs.readFileSync(f, "utf8");
  const crlf = raw.includes("\r\n");
  let txt = raw.replace(/\r\n/g, "\n");
  const a = txt.indexOf(START);
  const b = txt.indexOf(END);
  const sec = guideSection();
  txt = a >= 0 && b > a ? txt.slice(0, a) + sec + txt.slice(b + END.length) : txt.replace(/\n*$/, "\n\n") + sec + "\n";
  fs.writeFileSync(f, crlf ? txt.replace(/\n/g, "\r\n") : txt);
  console.log("wrote", (sec.match(/^\| GUIDE-/gm) ?? []).length, "GUIDE rows");
}
