import { BRAND } from "./brand";

/**
 * Names for the three main surfaces, built from the product name so they follow NEXT_PUBLIC_BRAND_NAME.
 * Use them in headings, document titles, email subjects and file names; not in every sentence.
 *
 *   dashboard: the "what to do next" screen at the top of the plan
 *   checklist: the two-page printable (fridge) checklist
 *   report:    the plan as a document: the PDFs, the plan email, the Copy-for-AI text
 *
 * Suffixes are lowercase and work for any name ("Porchlight Prep report", "Calm Prep report"). They never say "family".
 */
export function makeLabels(name: string, file: string) {
  return {
    dashboard: `${name} dashboard`,
    checklist: `${name} checklist`,
    report: `${name} report`,
    /** File names, without the extension or date. */
    files: {
      report: (full: boolean) => `${file}-report-${full ? "full" : "short"}`,
      reportAttachment: `${file}-report`,
      checklist: `${file}-checklist`,
    },
  } as const;
}

export const labels = makeLabels(BRAND.name, BRAND.file);
