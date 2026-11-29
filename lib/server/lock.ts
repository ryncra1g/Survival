import "server-only";

/**
 * One request at a time per key, in this server process. The live plan uses it so two quick changes to the same plan
 * run one after the other (each re-reads the plan and checks its version). It is not a cross-instance lock: the
 * version check in the route is what protects a plan when a second server handles the other tap.
 */
const tails = new Map<string, Promise<unknown>>();
export async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = tails.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.catch(() => {});
  tails.set(key, tail);
  try {
    return await run;
  } finally {
    if (tails.get(key) === tail) tails.delete(key);
  }
}
