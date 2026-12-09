# Brand labels

The product name is Porchlight Prep (see DECISION.md). Every surface builds its name from `lib/brand.ts` (`BRAND.name`, `BRAND.file`, `BRAND.slug`).
The three main surfaces get their names from `lib/brandLabels.ts`, which is built on `BRAND`:

| Label | Reads as (name "Porchlight Prep") | Used in |
|---|---|---|
| `labels.dashboard` | Porchlight Prep dashboard | plan page browser title; the dashboard's screen-reader heading |
| `labels.checklist` | Porchlight Prep checklist | fridge checklist PDF: big title, document title, file name `Porchlight-Prep-checklist.pdf` |
| `labels.report` | Porchlight Prep report | plan PDFs (top line, document title), plan email subject, Copy-for-AI text, file names `Porchlight-Prep-report-short-<date>.pdf`, `Porchlight-Prep-report-full-<date>.pdf`, `Porchlight-Prep-report.pdf` (email attachment) |

Rules: use a label in headings, document titles, subjects and file names, not in every sentence. Suffixes are lowercase, so
any name works ("Calm Prep report"). Buttons and menus keep the plain words people look for ("Fridge checklist",
"Download PDF"). Nothing here changes safety text, quantities or legal text. `tests/brandLabels.test.ts` checks that no
name is hard-coded in `app/`, `components/` or `lib/`, and that PDFs and emails carry the labels with no Amazon links.

## To set the name

The name is the default in `lib/brand.ts`. To use another name for a build, set `NEXT_PUBLIC_BRAND_NAME` in the build environment (never in a committed file) and rebuild. For the real deploy, set it to `Porchlight Prep` so it is explicit.
