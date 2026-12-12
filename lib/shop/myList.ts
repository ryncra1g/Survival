import { BRAND } from "@/lib/brand";
import { expandOwned } from "@/lib/catalog/kits";

/**
 * "My list" and "I have this" on the shop pages: item ids kept only in this browser (localStorage), never sent anywhere, with no
 * account and no cookie. Every storage call is in try/catch: where storage is blocked (a private window, site data off) the list
 * lives in this page's memory instead, so it still works until the page is closed. Neither is carried into the plan.
 *  - the list: what the visitor wants to buy;
 *  - "have": what they already have, so the shop can skip it (a card's "Add the ones I need" adds only what is not marked).
 * An id that used to be a bundle (lib/catalog/kits.ts) reads as every part it became.
 */
const ID = /^[a-z0-9-]{1,40}$/;
const clean = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && ID.test(x)).slice(0, 200) : []);

function makeStore(key: string) {
  let memory: string[] = [];
  const listeners = new Set<() => void>();
  const read = (): string[] => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return memory;
      return expandOwned(clean(JSON.parse(raw)));
    } catch {
      return memory; // storage blocked or unreadable: the in-page copy
    }
  };
  const write = (ids: string[]) => {
    memory = ids;
    try {
      localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      /* blocked: the in-page copy above is the list */
    }
    for (const l of listeners) l();
  };
  const add = (id: string) => { if (ID.test(id) && !read().includes(id)) write([...read(), id]); };
  const addMany = (ids: string[]) => { const have = new Set(read()); const next = [...read(), ...ids.filter((i) => ID.test(i) && !have.has(i))]; if (next.length !== have.size) write(next); };
  const remove = (id: string) => write(read().filter((x) => x !== id));
  const subscribe = (fn: () => void): (() => void) => {
    listeners.add(fn);
    const onStorage = (e: StorageEvent) => { if (e.key === key || e.key === null) fn(); };
    try { window.addEventListener("storage", onStorage); } catch { /* no window */ }
    return () => {
      listeners.delete(fn);
      try { window.removeEventListener("storage", onStorage); } catch { /* no window */ }
    };
  };
  return { read, write, add, addMany, remove, subscribe, reset: () => { memory = []; } };
}

export const LIST_KEY = `${BRAND.slug}:shop-list`;
export const HAVE_KEY = `${BRAND.slug}:shop-have`;
const list = makeStore(LIST_KEY);
const have = makeStore(HAVE_KEY);

export const readList = list.read;
export const hasItem = (id: string) => list.read().includes(id);
export const addItem = list.add;
export const addItems = list.addMany;
export const removeItem = list.remove;
export const clearList = () => list.write([]);
export const subscribe = list.subscribe;

export const readHave = have.read;
export const addHave = have.add;
export const removeHave = have.remove;
export const subscribeHave = have.subscribe;

/** For tests: forget the in-page copies. */
export function resetMemory() { list.reset(); have.reset(); }
