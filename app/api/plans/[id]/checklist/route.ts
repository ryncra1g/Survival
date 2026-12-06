import type { PlanDocument } from "@/lib/plan/document";
import { renderFridgeChecklist } from "@/lib/pdf/FridgeChecklist";
import { isId } from "@/lib/ids";
import { commsOf } from "@/lib/plan/comms";
import { loadPlanFor } from "@/lib/server/access";
import { getSession } from "@/lib/server/session";
import { labels } from "@/lib/brandLabels";
import { stageChoice } from "@/lib/plan/short";
import { env } from "@/lib/server/env";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return new Response("Not found", { status: 404 });
  const plan = await loadPlanFor(await getSession(), id);
  if (!plan) return new Response("Not found", { status: 404 });
  const doc = plan.plan as PlanDocument;
  const pdf = await renderFridgeChecklist(doc, { stage: stageChoice(plan.checks, doc.overview), planUrl: `${env.appUrl}/plan/${plan.id}`, comms: commsOf(plan.inventory as Record<string, unknown> | null) });
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${labels.files.checklist}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
