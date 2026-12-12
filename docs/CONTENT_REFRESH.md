# Guides: monthly content refresh

The `/guides` pages are public, original content. Amazon Associates (and search engines) look for content that is recent, so the guides carry a visible "Last reviewed" date and the sitemap reports it. Review them **every month**, and never let the date go more than about 60 days old.

The date lives in one place: `lib/guides/reviewed.ts` (`GUIDES_LAST_REVIEWED`). Every guide, the index and the sitemap read it.

## The routine (about 30 minutes)

1. **Read each guide** (the list is `lib/guides/index.ts`; the pages are at `/guides`). Ask of each: is it still true, still calm, still useful? Fix wording in the guide file in `lib/guides/`.
2. **Re-open every source link** on each guide (the Sources list at the bottom, and any URL in a FACTCHECK `GUIDE-` row). Replace a moved page, or remove the sentence that depended on it and list it under "Left out" in `lib/guides/leftOut.ts`. (CDC and FoodSafety.gov return 403 to scripts; open them in a browser.)
3. **Check the numbers still come from the rules.** Nothing is typed into guide copy. If you changed a rule in `lib/rules/constants.ts`, the guides follow it; `tests/guides.test.ts` fails if a typed number sneaks in.
4. **Regenerate the FACTCHECK rows:** `npx tsx scripts/guide-factcheck.ts`. If you changed a sentence, its `GUIDE-` row changes with it and goes back to "needs owner". Do not mark any row approved unless you have checked it yourself; that is the owner's review.
5. **Add or improve one thing.** A new guide, a clearer example, a new related link. Small, real improvements keep the section from looking abandoned. A new guide needs: a file in `lib/guides/`, an entry in `lib/guides/index.ts`, `related` links both ways, and FACTCHECK rows for any sentence with a number or a safety instruction (use text already in the plan code when you can).
6. **Update the date:** set `GUIDES_LAST_REVIEWED` in `lib/guides/reviewed.ts` to today (ISO, `YYYY-MM-DD`).
7. **Run the checks, one at a time:** `npm run lint`, `npm test`, `npx next build`, `npm run test:e2e`, then the smoke loop. Open a draft PR; the owner reviews and merges.
8. **After it is live,** open `/sitemap.xml` and confirm the guide URLs show the new `lastmod` date.

## The shop (monthly, with the guides)

The public shop (`/shop`) is part of the same monthly pass.

1. **Mark reviewed items.** In /admin, open each item that should appear in the shop, re-check its price, spec and Buy link, tick "Reviewed for the public shop" and use Mark reviewed. Production lists only ticked items; the demo lists all.
2. **Re-check the why-lines** in `lib/shop/why.ts` and the summaries in `lib/shop/needs.ts` for each list. No numbers and no safety instructions of their own; required safety text comes from `lib/safety/required.ts`.
3. **Check the order** has not been bent: `tests/shop.test.ts` fails if the ranking reads a price, link or commission.
4. **Items due for review** (over 90 days) show in /admin; ones over the stale limit drop out of the shop and the plan on their own.

## Rules to keep

- Original wording. Never copy text from an official source beyond a short phrase; cite it in the page's Sources list.
- No Amazon links, names, logos or product content on guide pages. No Buy links. No tracking, forms or cookies.
- Safety text is inserted from code (`lib/safety/required.ts`), never rewritten by hand. No generators, grills or stoves indoors, no dryer-outlet back-feeding, no medication doses, no weapons or tactical content.
- Calm tone. No fear or urgency words (`tests/guides.test.ts` checks).
- One-person households exist: never write "your family".

## Why monthly

- Amazon's review looks for recent, original content on the public site (generally within about 60 days).
- Official pages change. A monthly pass catches a moved link before a reader does.
