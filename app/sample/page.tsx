import type { Metadata } from "next";
import { Subtitle } from "@/components/Subtitle";
import { StartButton } from "@/components/StartButton";
import { PlanView } from "@/components/PlanView";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { generatePlan } from "@/lib/plan/generate";
import { docForWeb } from "@/lib/plan/stage";
import { SAMPLE_HOUSEHOLD } from "@/lib/plan/sample";
import { DEFAULT_CONSTANTS } from "@/lib/rules/constants";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Sample plan", description: `A real ${BRAND.name} plan for a Long Island family of four, so you can see what you get.` };
export const revalidate = 86400;

/** Public sample so people can see exactly what they get before giving their email. */
export default async function Sample() {
  const { document: doc } = await generatePlan(SAMPLE_HOUSEHOLD, DEFAULT_CONSTANTS, SEED_CATALOG, { useLlm: false });
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 pb-32 md:pb-6">
      <PlanView
        doc={docForWeb(doc)}
        planId="sample"
        top={
          <>
            <div className="mb-4 flex items-center justify-between gap-3 text-sm text-muted">
              <p className="min-w-0">Sample: a Long Island family of four with a dog, 90 days.</p>
              <StartButton label="Build your own" small secondary />
            </div>
            <h1 className="text-2xl font-bold">{doc.title}</h1>
            <Subtitle text={doc.subtitle} />
            <p className="mt-1 text-xs text-muted">General guidance, not professional advice. <a href="/sources" className="tap-inline underline">Sources &amp; safety</a></p>
          </>
        }
      />
      {/* UX-47: one Build button (one amber button per page, DESIGN C5). On phones it is a bar in thumb reach, just above the section bar (57 px); on wider screens it is the end card. */}
      <div data-testid="sample-cta" className="no-print fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-10 border-t border-line bg-bg px-4 py-2 md:static md:z-auto md:my-6 md:rounded-xl md:border md:border-line md:bg-surface md:p-5 md:text-center">
        <p className="hidden text-lg font-semibold md:block">Want one for your household?</p>
        <div className="mx-auto flex max-w-3xl justify-center md:mt-3"><StartButton /></div>
      </div>
    </div>
  );
}
