# Brand labels

The product name is undecided. Every surface builds its name from `lib/brand.ts` (`BRAND.name`, `BRAND.file`, `BRAND.slug`).
The three main surfaces get their names from `lib/brandLabels.ts`, which is built on `BRAND`:

| Label | Reads as (name "Beforehand") | Used in |
|---|---|---|
| `labels.dashboard` | Beforehand dashboard | plan page browser title; the dashboard's screen-reader heading |
| `labels.checklist` | Beforehand checklist | fridge checklist PDF: big title, document title, file name `Beforehand-checklist.pdf` |
| `labels.report` | Beforehand report | plan PDFs (top line, document title), plan email subject, Copy-for-AI text, file names `Beforehand-report-short-<date>.pdf`, `Beforehand-report-full-<date>.pdf`, `Beforehand-report.pdf` (email attachment) |

Rules: use a label in headings, document titles, subjects and file names, not in every sentence. Suffixes are lowercase, so
any name works ("Calm Prep report"). Buttons and menus keep the plain words people look for ("Fridge checklist",
"Download PDF"). Nothing here changes safety text, quantities or legal text. `tests/brandLabels.test.ts` checks that no
name is hard-coded in `app/`, `components/` or `lib/`, and that PDFs and emails carry the labels with no Amazon links.

## To set the name

Set `NEXT_PUBLIC_BRAND_NAME=Beforehand` in the build environment (never in a committed file) and rebuild.
