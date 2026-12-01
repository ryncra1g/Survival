import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoLinkBanner } from "@/components/DemoLinkBanner";
import { LoginForm } from "@/components/AccountActions";
import { Notice } from "@/components/Notice";
import { Questionnaire } from "@/components/Questionnaire";
import { isId } from "@/lib/ids";
import { canAccessQuestionnaire } from "@/lib/server/access";
import { getSession } from "@/lib/server/session";
import { store } from "@/lib/server/store";

export const metadata: Metadata = { title: "Your questions", robots: { index: false } };

export default async function QPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  // CK-1: no session cookie at all means this browser did not keep the one we set when the plan was started (cookies blocked), or it
  // has gone. Say so, with a way forward, instead of a dead end. A browser that has a session but not this plan still gets the 404.
  if (!session && isId(id))
    return (
      <div className="mx-auto max-w-xl px-4 py-8" data-testid="cookies-blocked">
        <Notice tone="error" testId="cookies-blocked-notice">
          Your browser is blocking cookies, so we can&apos;t save your plan here. Allow cookies for this site, or enter your email to keep it.
        </Notice>
        <div className="mt-6">
          <LoginForm />
        </div>
      </div>
    );
  const q = isId(id) ? await store.getQuestionnaire(id) : null;
  if (!q || !(await canAccessQuestionnaire(session, q))) notFound();
  return (
    <>
      <div className="mx-auto max-w-xl px-4"><DemoLinkBanner /></div>
      <Questionnaire id={id} initial={q.answers} />
    </>
  );
}
