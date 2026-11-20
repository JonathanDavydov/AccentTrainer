import { analyze, type AnalyzeResponse, type L1 } from "./api";
import type { LessonItem } from "./lessons";
import { mockAnalyze } from "./mockAnalyze";

/**
 * Practice mode uses the fake analyzer by default, because the backend mock always
 * answers "this ship" whatever word is on screen. Set NEXT_PUBLIC_USE_MOCK_ANALYZE=false
 * in frontend/.env.local to send recordings to the real backend instead.
 */
export const USE_MOCK_ANALYZE = process.env.NEXT_PUBLIC_USE_MOCK_ANALYZE !== "false";

export async function analyzeAttempt(opts: {
  audio: Blob | null;
  item: LessonItem;
  sounds: string[];
  attempt: number;
  l1: L1;
}): Promise<AnalyzeResponse> {
  if (USE_MOCK_ANALYZE || !opts.audio) {
    await new Promise((r) => setTimeout(r, 700)); // feel like a real request
    return mockAnalyze(opts.item, opts.sounds, opts.attempt, opts.l1);
  }
  return analyze(opts.audio, opts.item.text, opts.l1);
}
