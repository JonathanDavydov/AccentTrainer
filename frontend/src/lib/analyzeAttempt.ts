import { analyze, type AnalyzeResponse, type L1 } from "./api";
import { plain, type Unit } from "./course";
import { mockAnalyze } from "./mockAnalyze";

// NEXT_PUBLIC_USE_MOCK_ANALYZE=true fakes results, for working on the UI without the backend.
export const USE_MOCK_ANALYZE = process.env.NEXT_PUBLIC_USE_MOCK_ANALYZE === "true";

export async function analyzeAttempt(opts: { audio: Blob; text: string; unit: Unit; attempt: number; l1: L1 }): Promise<AnalyzeResponse> {
  if (USE_MOCK_ANALYZE) {
    await new Promise((r) => setTimeout(r, 700));
    return mockAnalyze(opts.text, opts.unit, opts.attempt, opts.l1);
  }
  return analyze(opts.audio, plain(opts.text), opts.l1);
}
