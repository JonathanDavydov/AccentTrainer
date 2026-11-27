// A stand-in for POST /analyze while the real model isn't connected.
// The backend mock always answers "this ship", so for practice we fake a
// response for the word actually on screen. It plays out a typical learner:
// 1st try = the usual Spanish-speaker mistake, 2nd = close, 3rd+ = correct.

import type { AnalyzeResponse, L1, PhonemeResult } from "./api";
import type { LessonItem } from "./lessons";

/** What each sound typically turns into for Spanish speakers, and its tip_id. */
const SPANISH_SWAPS: Record<string, { heard: string; tipId: string }> = {
  ð: { heard: "d", tipId: "th_voiced" },
  θ: { heard: "t", tipId: "th_voiceless" },
  ɪ: { heard: "i", tipId: "short_i" },
  ʃ: { heard: "tʃ", tipId: "sh_vs_ch" },
  v: { heard: "b", tipId: "v_vs_b" },
  z: { heard: "s", tipId: "z_vs_s" },
  dʒ: { heard: "j", tipId: "j_vs_y" },
};

const VOWELS = new Set(["a", "e", "i", "o", "u", "æ", "ɑ", "ɑː", "ɛ", "ɪ", "iː", "ʌ", "ə", "ɚ", "uː", "oʊ", "eɪ", "aɪ", "aʊ"]);

const okScore = () => 0.88 + Math.random() * 0.1;

export function mockAnalyze(item: LessonItem, sounds: string[], attempt: number, l1: L1): AnalyzeResponse {
  const level = attempt <= 1 ? "wrong" : attempt === 2 ? "close" : "ok";
  const phonemes: PhonemeResult[] = [];
  let erred = false;

  item.phonemes.forEach((word, wi) => {
    word.forEach((p, pi) => {
      // "school" -> "eschool": an extra vowel before a word-initial s + consonant.
      const sCluster = sounds.includes("s") && p === "s" && pi === 0 && word[1] && !VOWELS.has(word[1]);
      if (sCluster && level !== "ok" && !erred) {
        erred = true;
        phonemes.push({ expected: null, heard: "ɛ", status: "extra", score: level === "close" ? 0.5 : 0.1, word_index: wi, tip_id: "s_cluster_e" });
      }
      const swap = SPANISH_SWAPS[p];
      if (sounds.includes(p) && swap && level !== "ok" && !erred) {
        erred = true;
        phonemes.push(
          level === "wrong"
            ? { expected: p, heard: swap.heard, status: "wrong", score: 0.15, word_index: wi, tip_id: swap.tipId }
            : { expected: p, heard: p, status: "close", score: 0.58, word_index: wi, tip_id: swap.tipId },
        );
      } else {
        phonemes.push({ expected: p, heard: p, status: "ok", score: okScore(), word_index: wi, tip_id: null });
      }
    });
  });

  const overall = level === "wrong" ? 0.45 : level === "close" ? 0.74 : 0.9 + Math.random() * 0.08;
  const words = item.text.split(/\s+/).map((text, wi) => {
    const mine = phonemes.filter((p) => p.word_index === wi);
    const score = mine.reduce((sum, p) => sum + (p.score ?? 0), 0) / Math.max(mine.length, 1);
    return { text, score: Math.round(score * 100) / 100 };
  });

  return { target_text: item.text, l1, words, phonemes, overall: Math.round(overall * 100) / 100 };
}
