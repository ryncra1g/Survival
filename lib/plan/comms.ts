import type { Block, PlanDocument } from "./document";

/**
 * The household's own entries in "Communications plan (fill in)": names, phone numbers and meeting places they type on the dashboard.
 * Plain text only, with length limits. Saved with the plan in its encrypted column (no migration), and shown only on the web, in the
 * PDF and on the fridge sheet. They never go in an email or an email attachment, to the AI model, to Copy for AI, to analytics or to a log.
 */
export type CommsKind = "name" | "phone" | "place" | "note";
export interface CommsField {
  id: string;
  /** Screen-reader label (also the placeholder). */
  label: string;
  kind: CommsKind;
}
export const COMMS_LIMITS: Record<CommsKind, number> = { name: 60, phone: 30, place: 120, note: 120 };

export const COMMS_FIELDS: Record<string, CommsField> = {
  "contact-name": { id: "contact-name", label: "Out-of-area contact: name", kind: "name" },
  "contact-phone": { id: "contact-phone", label: "Out-of-area contact: phone", kind: "phone" },
  "buddy-name": { id: "buddy-name", label: "Who checks on me: name", kind: "name" },
  "buddy-phone": { id: "buddy-phone", label: "Who checks on me: phone", kind: "phone" },
  "meet-near": { id: "meet-near", label: "Meeting place near home", kind: "place" },
  "meet-far": { id: "meet-far", label: "Meeting place outside the neighborhood", kind: "place" },
  school: { id: "school", label: "School or daycare pickup: who picks up", kind: "note" },
};
export const COMMS_IDS = Object.keys(COMMS_FIELDS);
export const isCommsId = (id: string) => Object.prototype.hasOwnProperty.call(COMMS_FIELDS, id);

/** One typed value, as stored: control characters and angle brackets removed, spaces collapsed, cut to the field's limit. */
export function cleanComms(id: string, value: string): string {
  const f = COMMS_FIELDS[id];
  if (!f) return "";
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, COMMS_LIMITS[f.kind]);
}
export function cleanCommsMap(input: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, v] of Object.entries(input)) if (isCommsId(id)) out[id] = cleanComms(id, String(v));
  return out;
}

/** Where the entries live inside the plan's encrypted inventory column. It is not a valid item id, so no item can collide with it. */
export const COMMS_KEY = "_comms";
type Sealed = Record<string, unknown> | null | undefined;
export function commsOf(inventory: Sealed): Record<string, string> {
  const raw = inventory?.[COMMS_KEY];
  return raw && typeof raw === "object" ? cleanCommsMap(raw as Record<string, string>) : {};
}
/** The inventory with these entries stored (empty values are dropped; no entries removes the key). */
export function withComms<T extends Record<string, unknown>>(inventory: T | null | undefined, comms: Record<string, string>): Record<string, unknown> {
  const rest = { ...(inventory ?? {}) } as Record<string, unknown>;
  delete rest[COMMS_KEY];
  const kept = Object.fromEntries(Object.entries(comms).filter(([, v]) => v));
  return Object.keys(kept).length ? { ...rest, [COMMS_KEY]: kept } : rest;
}
/** The inventory without the entries: what the inventory screens and the shopping list should see. */
export function withoutComms<T extends Record<string, unknown>>(inventory: T | null | undefined): T | null {
  if (!inventory) return null;
  const rest = { ...inventory } as Record<string, unknown>;
  delete rest[COMMS_KEY];
  return rest as T;
}

/** "Open in Google Maps" for a typed meeting place. Web only; the typed text is sent to Google when the link is tapped. */
export const mapsSearchUrl = (text: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;

/** The text a row shows in print: the typed values joined, or the row's own blank line when nothing was typed. */
const rowText = (fields: CommsField[], comms: Record<string, string>) => fields.map((f) => comms[f.id]).filter(Boolean).join(", ");

/** The plan with the household's entries in the fill-in rows (for the PDF only). With no entries the plan is returned as it is. */
export function applyComms(doc: PlanDocument, comms: Record<string, string> | undefined): PlanDocument {
  if (!comms || !Object.values(comms).some(Boolean)) return doc;
  const fill = (b: Block): Block => {
    if (b.type !== "table" || !b.fill) return b;
    return { ...b, rows: b.rows.map((r, i) => { const f = b.fill?.[i]; const t = f ? rowText(f.map((x) => COMMS_FIELDS[x]).filter(Boolean), comms) : ""; return t ? [r[0], t, ...r.slice(2)] : r; }) };
  };
  return { ...doc, sections: doc.sections.map((s) => ({ ...s, blocks: s.blocks.map(fill) })) };
}
