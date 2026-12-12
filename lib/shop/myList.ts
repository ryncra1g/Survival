import { BRAND } from "@/lib/brand";

/**
 * "My list": item ids the visitor ticked in the shop, kept only in this browser (localStorage), never sent anywhere, with no
 * account and no cookie. Every storage call is in try/catch: where storage is blocked (a private window, site data off) the list
 * lives in this page's memory instead, so it still works until the page is closed. It is not carried into the plan.
 */
export const LIST_KEY = `${BRAND.slug}:shop-list`;
const ID = /^[a-z0-9-]{1,40}$/;

let memory: string[] = [];
const listeners = new Set<() => void>();

const clean = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && ID.test(x)).slice(0, 200) : []);

export function readList(): string[] {
  try {
    const raw = localStorage.getItem(LIST_KEY);
    if (raw === null) return memory;
    return clean(JSON.parse(raw));
  } catch {
    return memory; // storage blocked or unreadable: the in-page copy
  }
}

function writeList(ids: string[]) {
  memory = ids;
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(ids));
  } catch {
    /* blocked: the in-page copy above is the list */
  }
  for (const l of listeners) l();
}

export const hasItem = (id: string) => readList().includes(id);
export const addItem = (id: string) => { if (ID.test(id) && !hasItem(id)) writeList([...readList(), id]); };
export const removeItem = (id: string) => writeList(readList().filter((x) => x !== id));
export const clearList = () => writeList([]);

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => { if (e.key === LIST_KEY || e.key === null) fn(); };
  try { window.addEventListener("storage", onStorage); } catch { /* no window */ }
  return () => {
    listeners.delete(fn);
    try { window.removeEventListener("storage", onStorage); } catch { /* no window */ }
  };
}

/** For tests: forget the in-page copy. */
export function resetMemory() { memory = []; }
