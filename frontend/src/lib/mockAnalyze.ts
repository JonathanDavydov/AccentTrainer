// Fake /analyze for demo mode: 1st try = the typical mistake, 2nd = close, 3rd+ = correct.

import type { AnalyzeResponse, L1, PhonemeResult } from "./api";
import { plain, segmentWords, type Unit } from "./course";

const SWAP: Record<string, string> = { ð: "d", θ: "t", ɪ: "i", ʃ: "tʃ", v: "b", z: "s", dʒ: "j" };

export function mockAnalyze(text: string, unit: Unit, attempt: number, l1: L1): AnalyzeResponse {
  const level = attempt <= 1 ? "wrong" : attempt === 2 ? "close" : "ok";
  const sound = unit.sounds[0];
  const tip = unit.tipIds[0];
  const phonemes: PhonemeResult[] = [];
  let erred = false;

  segmentWords(text).forEach((segs, wi) => {
    for (const seg of segs) {
      if (!seg.target) {
        phonemes.push({ expected: "a", heard: "a", status: "ok", score: 0.95, word_index: wi, tip_id: null });
        continue;
      }
      const bad = level !== "ok" && !erred;
      if (bad) erred = true;
      if (unit.id === "s-cluster" && bad) {
        phonemes.push({ expected: null, heard: "ɛ", status: "extra", score: null, word_index: wi, tip_id: tip });
      }
      if (bad && level === "wrong" && unit.id !== "s-cluster") {
        phonemes.push({ expected: sound, heard: SWAP[sound] ?? "a", status: "wrong", score: 0.1, word_index: wi, tip_id: tip });
      } else if (bad && level === "close" && unit.id !== "s-cluster") {
        phonemes.push({ expected: sound, heard: sound, status: "close", score: 0.5, word_index: wi, tip_id: tip });
      } else {
        phonemes.push({ expected: sound, heard: sound, status: "ok", score: 0.92, word_index: wi, tip_id: null });
      }
    }
  });

  const overall = level === "wrong" ? 0.5 : level === "close" ? 0.75 : 0.95;
  const words = plain(text).split(/\s+/).map((w) => ({ text: w, score: overall }));
  return { target_text: plain(text), l1, words, phonemes, overall };
}
