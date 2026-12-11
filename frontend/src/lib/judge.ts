import type { AnalyzeResponse, PhonemeResult, PhonemeStatus } from "./api";
import { segmentWords, type Unit } from "./course";

export type Verdict = "ok" | "close" | "wrong" | "unclear";
export type Mark = PhonemeStatus | "idle";

export interface Judgement {
  verdict: Verdict;
  passed: boolean;
  focus: PhonemeResult | null;
  /** Per word, per segment. Only target segments get a status. */
  marks: Mark[][];
}

const UNCLEAR_MISSING_SHARE = 0.5;
const FALLBACK_PASS = 0.7;
const BAD: PhonemeStatus[] = ["wrong", "missing", "extra"];
const RANK: Record<Mark, number> = { idle: 0, ok: 1, close: 2, wrong: 3, missing: 3, extra: 3 };

function targetsOf(result: AnalyzeResponse, unit: Unit): PhonemeResult[] {
  return result.phonemes.filter((p, i) => {
    if (p.tip_id && unit.tipIds.includes(p.tip_id)) return true;
    if (p.expected === null || !unit.sounds.includes(p.expected)) return false;
    if (unit.id !== "s-cluster") return true;
    const first = result.phonemes.find((q) => q.word_index === p.word_index && q.status !== "extra");
    return first === result.phonemes[i];
  });
}

export function judge(result: AnalyzeResponse, unit: Unit, text: string): Judgement {
  const targets = targetsOf(result, unit);
  const missed = (p: PhonemeResult) => BAD.includes(p.status) || (!!unit.strict && p.status === "close");
  const expectedCount = result.phonemes.filter((p) => p.expected !== null).length;
  const missingCount = result.phonemes.filter((p) => p.status === "missing").length;

  let verdict: Verdict;
  let focus: PhonemeResult | null = null;
  if (expectedCount === 0 || missingCount / expectedCount >= UNCLEAR_MISSING_SHARE) {
    verdict = "unclear";
  } else if (targets.length === 0) {
    focus = result.phonemes.find((p) => p.status !== "ok") ?? null;
    verdict = result.overall >= FALLBACK_PASS ? "ok" : "wrong";
  } else if ((focus = targets.find(missed) ?? null)) {
    verdict = "wrong";
  } else if ((focus = targets.find((p) => p.status === "close") ?? null)) {
    verdict = "close";
  } else {
    verdict = "ok";
  }

  const fallback: Mark = verdict === "ok" ? "ok" : verdict === "close" ? "close" : "wrong";
  const norm = (s: PhonemeStatus): Mark => (unit.strict && s === "close" ? "wrong" : s);
  const marks = segmentWords(text).map((segs, wi) => {
    const inWord = targets.filter((p) => p.word_index === wi);
    const extraBad = inWord.some((p) => p.status === "extra");
    const aligned = inWord.filter((p) => p.status !== "extra");
    const nTargets = segs.filter((s) => s.target).length;
    const worst = aligned.reduce<Mark>((m, p) => (RANK[norm(p.status)] > RANK[m] ? norm(p.status) : m), "idle");
    let k = 0;
    return segs.map((seg): Mark => {
      if (!seg.target) return "idle";
      const p = aligned[k++];
      if (extraBad) return "wrong";
      if (aligned.length === nTargets && p) return norm(p.status);
      return worst === "idle" ? fallback : worst;
    });
  });

  return { verdict, passed: verdict === "ok" || verdict === "close", focus, marks };
}
