import { InventorySchema, seedInventory } from "@/lib/accountData";
import { flags } from "@/lib/flags";
import { isId } from "@/lib/ids";
import { commsOf, withComms } from "@/lib/plan/comms";
import { withLock } from "@/lib/server/lock";
import { loadPlanFor } from "@/lib/server/access";
import { err, json, readJson, sameOrigin } from "@/lib/server/http";
import { getSession } from "@/lib/server/session";
import { store } from "@/lib/server/store";

/**
 * D2 inventory (accounts track, behind ACCOUNTS_ENABLED). Saved on the plan, encrypted: without an
 * account it opens in this browser for 30 days; with a confirmed email, on any device.
 * Same access rule as the plan (loadPlanFor).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!flags().accounts) return err("Not found", 404);
  const { id } = await params;
  if (!isId(id)) return err("Not found", 404);
  const plan = await loadPlanFor(await getSession(), id);
  if (!plan) return err("Not found", 404);
  return json({ inventory: seedInventory(plan.inventory, plan.checks) });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!flags().accounts) return err("Not found", 404);
  if (!sameOrigin(req)) return err("Bad origin", 403);
  const { id } = await params;
  if (!isId(id)) return err("Not found", 404);
  const plan = await loadPlanFor(await getSession(), id);
  if (!plan) return err("Not found", 404);
  const body = await readJson<{ inventory?: unknown }>(req, 60_000);
  const parsed = InventorySchema.safeParse(body?.inventory);
  if (!parsed.success) return err("Invalid inventory");
  // The communications entries share this sealed column; saving the inventory keeps them (read under the same lock as their save).
  return withLock(`plan:${id}`, async () => {
    const latest = await loadPlanFor(await getSession(), id);
    if (!latest) return err("Not found", 404);
    await store.updatePlan(plan.id, { inventory: withComms(parsed.data, commsOf(latest.inventory as Record<string, unknown> | null)) as never });
    return json({ ok: true });
  });
}
