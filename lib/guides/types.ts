import type { OfficialLink } from "@/lib/zip/resources";

/**
 * Guide pages (/guides). Every sentence that carries a safety instruction or a number is an Item with a FACTCHECK row id:
 * either an existing row (the string is reused from the plan code) or a new GUIDE- row, which also carries its official source
 * (`src`). scripts/guide-factcheck.ts writes the new rows into docs/FACTCHECK.md from this data, so the text there is the text shown.
 * Numbers are never typed into copy: they come from lib/rules/constants.ts, the engine, or text already in the plan code.
 */
export interface Cite {
  /** The FACTCHECK row id. */
  row: string;
  /** Official source URL(s) for a new GUIDE- row. Absent when `row` is an existing row (reused text). */
  src?: string;
}
export interface Item extends Partial<Cite> {
  text: string;
}
export type Block =
  | { type: "p"; item: Item }
  | { type: "ul"; items: Item[] }
  | { type: "table"; caption: string; columns: string[]; rows: string[][]; cite?: Cite }
  | { type: "note"; title: string; item: Item };

export interface Section {
  heading: string;
  blocks: Block[];
}

export interface Guide {
  slug: string;
  /** The source file, for the FACTCHECK rows. */
  file: string;
  title: string;
  /** Meta description and the index card line. */
  description: string;
  /** One paragraph at the top. Plain: no numbers and no safety instructions (those live in the sections, with FACTCHECK rows). */
  summary: string;
  sections: Section[];
  sources: OfficialLink[];
  /** Slugs of related guides. */
  related: string[];
  /** The slug of the shop list (lib/shop/needs.ts) this guide links to. A plain link, never a Buy link. */
  shop?: string;
}

export const item = (text: string, row?: string, src?: string): Item => ({ text, ...(row ? { row } : {}), ...(src ? { src } : {}) });
export const P = (text: string, row?: string, src?: string): Block => ({ type: "p", item: item(text, row, src) });
export const UL = (...items: Item[]): Block => ({ type: "ul", items });
export const NOTE = (title: string, text: string, row?: string, src?: string): Block => ({ type: "note", title, item: item(text, row, src) });
