import type { AnalyzeResponse, PhonemeResult, PhonemeStatus } from "./api";
import { isTargetPosition, type Lesson, type LessonItem } from "./lessons";

export type Verdict = "ok" | "close" | "wrong" | "unclear";
export type Mark = PhonemeStatus | "idle";

export interface Judgement {
  verdict: Verdict;
  passed: boolean;
  focus: PhonemeResult | null;
  /** Per word, per letter group: the status shown on the word. Only lesson sounds get one. */
  marks: Mark[][];
}

const UNCLEAR_MISSING_SHARE = 0.5;
const FALLBACK_PASS = 0.7;
const BAD: PhonemeStatus[] = ["wrong", "missing", "extra"];

function targetsOf(result: AnalyzeResponse, lesson: Lesson): PhonemeResult[] {
  return result.phonemes.filter((p, i) => {
    if (p.tip_id && lesson.tipIds.includes(p.tip_id)) return true;
    if (p.expected === null || !lesson.sounds.includes(p.expected)) return false;
    if (lesson.id !== "s-cluster") return true;
    const firstInWord = result.phonemes.find((q) => q.word_index === p.word_index && q.status !== "extra");
    return firstInWord === result.phonemes[i];
  });
}

export function judge(result: AnalyzeResponse, lesson: Lesson, item: LessonItem): Judgement {
  const targets = targetsOf(result, lesson);
  const missed = (p: PhonemeResult) => BAD.includes(p.status) || (lesson.strict && p.status === "close");

  let verdict: Verdict;
  let focus: PhonemeResult | null = null;
  const expectedCount = result.phonemes.filter((p) => p.expected !== null).length;
  const missingCount = result.phonemes.filter((p) => p.status === "missing").length;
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

  const marks = marksFor(result, lesson, item, verdict, targets);
  return { verdict, passed: verdict === "ok" || verdict === "close", focus, marks };
}

function marksFor(result: AnalyzeResponse, lesson: Lesson, item: LessonItem, verdict: Verdict, targets: PhonemeResult[]): Mark[][] {
  const fallback: Mark = verdict === "ok" ? "ok" : verdict === "close" ? "close" : "wrong";
  return item.phonemes.map((word, wi) => {
    const inWord = result.phonemes.filter((p) => p.word_index === wi);
    const aligned = inWord.filter((p) => p.status !== "extra");
    const extraHere = inWord.some((p) => p.status === "extra" && targets.includes(p));
    return word.map((_, pi) => {
      if (!isTargetPosition(lesson, word, pi)) return "idle";
      if (extraHere) return "wrong";
      const p = aligned.length === word.length ? aligned[pi] : null;
      if (!p) return fallback;
      return lesson.strict && p.status === "close" ? "wrong" : p.status;
    });
  });
}
