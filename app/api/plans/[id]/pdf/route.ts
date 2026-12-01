import type { PlanDocument } from "@/lib/plan/document";
import { flags } from "@/lib/flags";
import { renderPlanPdf } from "@/lib/pdf/PlanPdf";
import { isId } from "@/lib/ids";
import { applyComms, commsOf } from "@/lib/plan/comms";
import { loadPlanFor } from "@/lib/server/access";
import { getSession } from "@/lib/server/session";
import { BRAND } from "@/lib/brand";
import { stageChoice } from "@/lib/plan/short";
import { env } from "@/lib/server/env";

export const maxDuration = 30;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return new Response("Not found", { status: 404 });
  const plan = await loadPlanFor(await getSession(), id);
  if (!plan) return new Response("Not found", { status: 404 });
  // The household's own communications-plan entries print here (a download), never in an email or its attachment.
  const doc = applyComms(plan.plan as PlanDocument, commsOf(plan.inventory as Record<string, unknown> | null));
  // The short plan by default; ?full=1 is "Download the full plan". The shopping list follows the household's current stage choice.
  const full = new URL(req.url).searchParams.get("full") === "1";
  const pdf = await renderPlanPdf(doc, { diyTips: flags().diyTips, full, stage: stageChoice(plan.checks, doc.overview), planUrl: `${env.appUrl}/plan/${plan.id}` });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${BRAND.file}-${full ? "full-plan" : "short-plan"}-${plan.created_at.slice(0, 10)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
