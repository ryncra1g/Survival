import type { Block, Guide } from "./types";

/** Everything below reads guide data only, so the test and scripts/guide-factcheck.ts see exactly what the page shows. */
export interface Cited { row: string; src?: string; text: string }

const tableText = (b: Extract<Block, { type: "table" }>) => [b.caption, b.columns.filter(Boolean).join(" | "), ...b.rows.map((r) => r.join(" | "))].join(" / ");

export function citedItems(g: Guide): Cited[] {
  const out: Cited[] = [];
  for (const s of g.sections)
    for (const b of s.blocks) {
      if (b.type === "p" || b.type === "note") {
        if (b.item.row) out.push({ row: b.item.row, src: b.item.src, text: b.item.text });
      } else if (b.type === "ul") {
        for (const i of b.items) if (i.row) out.push({ row: i.row, src: i.src, text: i.text });
      } else if (b.cite) out.push({ row: b.cite.row, src: b.cite.src, text: tableText(b) });
    }
  return out;
}

/** Every sentence on the page that is not a cited item (summary, uncited paragraphs), and every cited one, for the checks. */
export function uncitedText(g: Guide): string[] {
  const out: string[] = [g.summary];
  for (const s of g.sections)
    for (const b of s.blocks) {
      if (b.type === "p" || b.type === "note") {
        if (!b.item.row) out.push(b.item.text);
      } else if (b.type === "ul") {
        for (const i of b.items) if (!i.row) out.push(i.text);
      } else if (!b.cite) out.push(tableText(b));
    }
  return out;
}

/** All text a visitor can read on the guide page (not the Sources list), plus its title and description. */
export function pageText(g: Guide): string[] {
  const out: string[] = [g.title, g.description, g.summary];
  for (const s of g.sections) {
    out.push(s.heading);
    for (const b of s.blocks) {
      if (b.type === "p") out.push(b.item.text);
      else if (b.type === "note") out.push(b.title, b.item.text);
      else if (b.type === "ul") out.push(...b.items.map((i) => i.text));
      else out.push(b.caption, ...b.columns, ...b.rows.flat());
    }
  }
  return out;
}
