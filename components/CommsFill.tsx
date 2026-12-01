"use client";
import { useEffect, useRef, useState } from "react";
import { COMMS_FIELDS, COMMS_LIMITS, cleanComms, mapsSearchUrl } from "@/lib/plan/comms";
import type { Block } from "@/lib/plan/document";
import { useLive, type LiveState } from "./useLiveOwned";

export type CommsArea = { zip: string; larger?: string; evac?: { label: string; url: string } };

type Table = Extract<Block, { type: "table" }>;
const SAVE_DELAY_MS = 700;

/**
 * "Communications plan (fill in)": every blank is a text field. Saved as you type (debounced) with the plan, encrypted, using the
 * same version check as the live plan. Plain text only: React shows it as text, the server cleans it and cuts it to length.
 * Meeting places get an "Open in Google Maps" link (web only; the typed text goes to Google when it is tapped).
 */
export function CommsFill({ b, planId, live, initial, area }: { b: Table; planId: string; live: LiveState | undefined; initial: Record<string, string>; area?: CommsArea }) {
  const lv = useLive(planId, live);
  const [vals, setVals] = useState<Record<string, string>>(initial);
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">("");
  const dirty = useRef(new Set<string>());
  const latest = useRef(vals);
  latest.current = vals;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef(false);

  async function flush() {
    timer.current = null;
    if (inflight.current) { timer.current = setTimeout(flush, SAVE_DELAY_MS); return; }
    const ids = [...dirty.current];
    if (!ids.length) return;
    dirty.current = new Set();
    const fields = Object.fromEntries(ids.map((id) => [id, cleanComms(id, latest.current[id] ?? "")]));
    inflight.current = true;
    setStatus("saving");
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(`/api/plans/${planId}/comms`, { method: "PUT", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({ rev: lv.getRev(), fields }) });
        if (res.status === 409) {
          // The plan was rebuilt elsewhere: take its version and try once more with the same words.
          const j = (await res.json().catch(() => ({}))) as { rev?: number };
          if (typeof j.rev === "number") { lv.setRev(j.rev); continue; }
        }
        if (!res.ok) ids.forEach((id) => dirty.current.add(id)); // not saved: send it again with the next save
        setStatus(res.ok ? "saved" : "error");
        return;
      }
      ids.forEach((id) => dirty.current.add(id));
      setStatus("error");
    } catch {
      ids.forEach((id) => dirty.current.add(id));
      setStatus("error");
    } finally {
      inflight.current = false;
      if (dirty.current.size && !timer.current) timer.current = setTimeout(flush, SAVE_DELAY_MS);
    }
  }
  const schedule = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, SAVE_DELAY_MS);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // Leaving the page with something not yet sent: send it now.
  useEffect(() => {
    const onHide = () => { if (dirty.current.size) { if (timer.current) clearTimeout(timer.current); void flush(); } };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onHide); };
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (id: string, v: string) => {
    setVals((p) => ({ ...p, [id]: v.slice(0, COMMS_LIMITS[COMMS_FIELDS[id].kind]) }));
    dirty.current.add(id);
    setStatus("");
    schedule();
  };

  return (
    <div className="my-4 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0" data-testid="comms-fill">
      <table className="w-full text-sm border-collapse">
        {b.caption && <caption className="text-left text-muted font-semibold pb-1">{b.caption}</caption>}
        <thead>
          <tr>{b.columns.map((c, i) => <th key={i} scope="col" className="text-left p-2 border-b-2 border-line bg-bg font-semibold">{c}</th>)}</tr>
        </thead>
        <tbody>
          {b.rows.map((r, ri) => {
            const ids = b.fill?.[ri] ?? null;
            return (
              <tr key={ri} className="align-top">
                <th scope="row" className="text-left p-2 border-b border-line font-normal">{r[0]}</th>
                <td className="p-2 border-b border-line">
                  {ids ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        {ids.map((id) => {
                          const f = COMMS_FIELDS[id];
                          if (!f) return null;
                          return (
                            <div key={id} className="flex-1">
                              <label htmlFor={`comms-${id}`} className="sr-only">{f.label}</label>
                              <input
                                id={`comms-${id}`}
                                data-comms={id}
                                type={f.kind === "phone" ? "tel" : "text"}
                                inputMode={f.kind === "phone" ? "tel" : undefined}
                                autoComplete="off"
                                maxLength={COMMS_LIMITS[f.kind]}
                                placeholder={f.kind === "name" ? "Name" : f.kind === "phone" ? "Phone" : f.kind === "place" ? "Name or address" : "Who picks up"}
                                value={vals[id] ?? ""}
                                onChange={(e) => change(id, e.target.value)}
                                className="w-full min-h-[44px] rounded-md border border-line bg-card px-3 text-base text-ink"
                              />
                            </div>
                          );
                        })}
                      </div>
                      {ids.map((id) => COMMS_FIELDS[id]?.kind === "place" && (vals[id] ?? "").trim() ? (
                        <a key={id} href={mapsSearchUrl(vals[id].trim())} target="_blank" rel="noopener noreferrer" data-maps={id} className="no-print inline-flex min-h-[44px] items-center text-sm underline">
                          Open in Google Maps<span className="sr-only"> (new tab): {COMMS_FIELDS[id].label}</span>
                        </a>
                      ) : null)}
                      {r[0] === "School/daycare pickup" && <span className="text-xs text-muted">{r[1]}</span>}
                    </div>
                  ) : (
                    r.slice(1).join(" ")
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="no-print mt-2 text-xs text-muted">Saved encrypted with your plan. Deleted after 30 days if you don&apos;t confirm an email.</p>
      <p className="no-print min-h-5 text-xs text-muted" role="status" aria-live="polite">{status === "saved" ? "Saved" : status === "saving" ? "Saving…" : status === "error" ? "Couldn't save. We'll try again when you type." : ""}</p>
      {area && (
        <p className="no-print mt-1 flex flex-wrap gap-x-4 text-sm">
          <a href={mapsSearchUrl(area.zip)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline">Map of your area<span className="sr-only"> (new tab)</span></a>
          {area.larger && <a href={mapsSearchUrl(area.larger)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline">Larger map of your area<span className="sr-only"> (new tab)</span></a>}
          {area.evac && <a href={area.evac.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline">{area.evac.label}<span className="sr-only"> (new tab)</span></a>}
        </p>
      )}
    </div>
  );
}
