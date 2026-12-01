"use client";
import { WaitMark } from "./WaitMark";

/**
 * The wait while a plan is built: the house-and-check mark drawing itself, with nothing else on screen (no words, no percentage).
 * One line for screen readers ("Building your plan"). The same mark is used wherever the app waits on real work (WaitMark).
 * Callers show it only once the wait has lasted about 400 ms, and keep it up for at least 800 ms (useDelayedBusy).
 */
export function BuildProgress({ label = "Building your plan" }: { label?: string }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4" data-testid="build-progress">
      <WaitMark label={label} />
    </div>
  );
}
