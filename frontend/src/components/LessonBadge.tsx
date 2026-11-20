"use client";

import { useSyncExternalStore } from "react";
import { loadProgress } from "@/lib/progress";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/**
 * A tick on lessons you've finished. No score on purpose (scores are still saved for later features).
 * Progress lives in localStorage, so this renders on the client only.
 */
export function LessonBadge({ lessonId }: { lessonId: string }) {
  const done = useSyncExternalStore(
    subscribe,
    () => loadProgress()[lessonId]?.completed ?? false,
    () => false,
  );
  if (!done) return null;
  return (
    <span className="grid size-7 place-items-center rounded-full bg-ok-bg text-sm font-bold text-ok" title="Completed" aria-label="Completed">
      ✓
    </span>
  );
}
