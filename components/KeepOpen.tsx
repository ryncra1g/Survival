"use client";
import { useEffect } from "react";

/** Tells the server the plan was opened, so the browser's cookie and the 30-day clock follow real use. Renders nothing. */
export function KeepOpen({ planId }: { planId: string }) {
  useEffect(() => {
    fetch(`/api/plans/${planId}/open`, { method: "POST", keepalive: true }).catch(() => {});
  }, [planId]);
  return null;
}
