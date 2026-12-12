/**
 * When a questionnaire (and the plan built from it) was last used: the later of "answers last changed" (updated_at) and
 * "plan last opened or used" (last_used_at). The 30-day deletion and the unconfirmed-email purge both read this one rule,
 * so they can never disagree. A row from before migration 0012 has no last_used_at and counts as its updated_at.
 * Returns NaN when no date can be read (callers never delete on NaN).
 */
export function lastUseMs(q: { updated_at: string; last_used_at?: string | null }): number {
  const a = Date.parse(q.updated_at);
  const b = q.last_used_at ? Date.parse(q.last_used_at) : NaN;
  if (Number.isNaN(a)) return b;
  return Number.isNaN(b) ? a : Math.max(a, b);
}
