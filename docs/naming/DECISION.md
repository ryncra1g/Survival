# Name decision: Porchlight Prep

**Chosen:** Porchlight Prep. **Date:** 2026-12-09. **Decided by:** the owner.

This replaces the working name "ReadyPlan" (retired: another emergency-planning app uses it) and the earlier favorite "First Things" (see `FIRST-THINGS.md`, kept as history; it was never applied in the code).

## Scope for now
- **Website only.** No app and no app-store listing yet.
- Set in code through `lib/brand.ts` (`DEFAULT_NAME`, overridable with `NEXT_PUBLIC_BRAND_NAME` at build time). Everything else reads `BRAND`:

  | | Value |
  |---|---|
  | `BRAND.name` | Porchlight Prep |
  | `BRAND.file` (file names) | Porchlight-Prep |
  | `BRAND.slug` (examples, headers, calendar ids) | porchlight-prep |
  | `labels.dashboard` / `checklist` / `report` | Porchlight Prep dashboard / checklist / report |

- `NEXT_PUBLIC_LEGAL_NAME` is **not** set. It needs the owner's legal name (an owner step). Until then the Terms say "the operator of Porchlight Prep".

## What was screened
Web searches only, by the owner and in earlier sessions. **This is not a legal opinion and not trademark clearance.** The repo does not hold the full list of search results for this name; the owner should add the dated results here if they want them kept.

The one conflict found so far:
- **Pixabits LLC has a pending application for PORCHLIGHT**, Serial No. 99404159, **Class 38** (telecommunications). Pending, not registered. Class 38 is not where an emergency-planning website sits, but a "Porchlight" mark in a neighboring field is the kind of thing an attorney should weigh before any app or paid branding.

## What is open (owner steps)
1. **Domain.** Check and register `porchlightprep.com` first (then variants). Not done.
2. **Social handles.** Check the same name on the main platforms. Not done.
3. **Pixabits PORCHLIGHT application (Serial 99404159, Class 38).** Watch its status; ask the attorney whether it matters for this use.
4. **Attorney review** before any app, app-store listing, paid advertising or paid branding. This includes a proper clearance search; the web searches above are not one.
5. **Legal name.** Set `NEXT_PUBLIC_LEGAL_NAME` (needs the owner's legal name).
6. **Mailing address and sending domain** for emails (`MAILING_ADDRESS`, `EMAIL_FROM` on a verified domain).
7. Any **Pixabits-owned goods or services** the owner wants checked for overlap (the owner's note: "Pixabits goods").

## Not changed by the rename
- Terms and Privacy wording (only the name flows through `BRAND`). `TERMS_VERSION` is not bumped: the Terms did not change in substance.
- Internal names that customers never see: the `READYPLAN_*` environment variable names, the dev-only encryption key text in `lib/server/env.ts`, and the comment at the top of `supabase/migrations/0001_init.sql` (an applied migration).
