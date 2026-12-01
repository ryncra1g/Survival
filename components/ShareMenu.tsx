"use client";
import { useEffect, useRef, useState } from "react";
import { useDelayedBusy, WaitMark } from "./WaitMark";

/**
 * D9 / PL-04: Share / Download / Print menu in the plan header.
 * Save my plan · Download PDF · Fridge checklist · Print · Copy for your AI assistant (+ calendar when given).
 * None of these need an email.
 */
export function ShareMenu({ planId, email = true, extra }: { planId: string; email?: boolean; extra?: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (focus: boolean) => {
      if (ref.current) ref.current.open = false;
      if (focus) ref.current?.querySelector("summary")?.focus();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open]);
  const item = "flex w-full min-h-11 items-center rounded-md px-3 text-sm text-left hover:bg-line/40";
  // A PDF is made when it is asked for, so the wait shows the same mark as a plan build (only if it lasts about 400 ms). Without
  // script, or if the request fails, the link just opens the file as a link always did.
  const [making, setMaking] = useState(false);
  const showMaking = useDelayedBusy(making);
  async function download(e: React.MouseEvent<HTMLAnchorElement>, label: string) {
    const href = e.currentTarget.href;
    // iPhone and iPad block a download started after an await: there the link is left to open the file itself.
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios || making || !window.fetch || !window.URL?.createObjectURL) return;
    e.preventDefault();
    setMaking(true);
    try {
      const r = await fetch(href, { credentials: "same-origin" });
      if (!r.ok) throw new Error(String(r.status));
      const name = /filename="?([^";]+)"?/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? `${label}.pdf`;
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      window.location.href = href;
    } finally {
      setMaking(false);
    }
  }
  return (
    <>
    {showMaking && (
      <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-bg/80" data-testid="pdf-wait">
        <WaitMark label="Preparing your PDF" />
      </div>
    )}
    <details ref={ref} className="relative no-print" data-testid="share-menu" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary aria-expanded={open} className="list-none cursor-pointer btn-ghost border border-line text-sm px-3 min-h-[44px] inline-flex items-center gap-2 [&::-webkit-details-marker]:hidden">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
        </svg>
        Share, download or print
      </summary>
      <div role="group" aria-label="Share, download or print" className="absolute left-0 bottom-full mb-1 z-40 w-72 card p-1 shadow-lg">
        {email && <a href="#email" className={item} onClick={() => ref.current && (ref.current.open = false)}>Save my plan</a>}
        <a href={`/api/plans/${planId}/pdf`} className={item} onClick={(e) => download(e, "plan")}>Download PDF (short plan)</a>
        <a href={`/api/plans/${planId}/pdf?full=1`} className={item} onClick={(e) => download(e, "full-plan")}>Download the full plan</a>
        <a href={`/api/plans/${planId}/checklist`} className={item} onClick={(e) => download(e, "fridge-checklist")}>Fridge checklist</a>
        <button type="button" className={item} onClick={() => window.print()}>Print</button>
        {extra}
      </div>
    </details>
    </>
  );
}
