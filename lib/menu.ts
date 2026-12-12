/**
 * Top-right site menu (owner brief D9 / LP-01). Only features that exist are listed:
 * the accounts-track items appear only when ACCOUNTS_ENABLED is on and the person is signed in.
 */
import { ID_RE } from "./ids";

export type MenuItem = { label: string; href: string } | { label: "Sign out"; action: "signout" };
export type MenuState = { signedIn: boolean; accounts: boolean };

export const VISITOR_ITEMS: { label: string; href: string }[] = [
  { label: "Help", href: "/help" },
  { label: "Guides", href: "/guides" },
  { label: "Shop by need", href: "/shop" },
  { label: "About", href: "/about" },
  { label: "Sources & safety", href: "/sources" },
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
];

/** Accounts-track pages (Batch D). Never shown while ACCOUNTS_ENABLED is off. */
export const ACCOUNT_ITEMS: { label: string; href: string }[] = [
  { label: "My plans", href: "/account/plans" },
  { label: "Household & inventory", href: "/account/inventory" },
  { label: "My places", href: "/account/places" },
  { label: "Reminders", href: "/account/reminders" },
];

export function menuItems({ signedIn, accounts }: MenuState): MenuItem[] {
  if (!signedIn) return [{ label: "Sign in", href: "/account" }, ...VISITOR_ITEMS];
  return [
    ...(accounts ? ACCOUNT_ITEMS : [{ label: "My plan", href: "/account" }]),
    { label: "Privacy & data", href: "/account#data" },
    ...VISITOR_ITEMS,
    { label: "Sign out", action: "signout" },
  ];
}

/** On a plan page (/plan/<id>, or a page under it) the menu also offers the plan's own actions, so they are reachable from every tab. */
export function planIdFromPath(pathname: string | null | undefined): string | null {
  const m = /^\/plan\/([^/]+)(?:\/|$)/.exec(pathname ?? "");
  return m && ID_RE.test(m[1]) ? m[1] : null;
}

export type PlanMenuItem = { label: string; href: string } | { label: string; action: "print" };

/** `canSave`: this plan has no email saved yet (the Save my plan box is on the page). Print needs no email. */
export function planMenuItems(planId: string, canSave: boolean): PlanMenuItem[] {
  return [
    ...(canSave ? [{ label: "Save my plan", href: `/plan/${planId}#email` }] : []),
    { label: "Download PDF (short plan)", href: `/api/plans/${planId}/pdf` },
    { label: "Download the full plan", href: `/api/plans/${planId}/pdf?full=1` },
    { label: "Fridge checklist", href: `/api/plans/${planId}/checklist` },
    { label: "Print", action: "print" },
  ];
}
