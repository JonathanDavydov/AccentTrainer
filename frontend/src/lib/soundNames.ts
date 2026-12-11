// Learners don't read IPA, so the UI never shows it. The model and API still use IPA;
// this turns each symbol into letters a learner recognises, plus an example word
// when the letters alone are ambiguous ("th" is two different sounds).

const NAMES: Record<string, { letters: string; example?: string }> = {
  ð: { letters: "th", example: "this" },
  θ: { letters: "th", example: "think" },
  ɪ: { letters: "i", example: "ship" },
  iː: { letters: "ee", example: "sheep" },
  i: { letters: "ee", example: "sheep" },
  ʃ: { letters: "sh" },
  tʃ: { letters: "ch" },
  dʒ: { letters: "j" },
  j: { letters: "y", example: "yes" },
  v: { letters: "v" },
  b: { letters: "b" },
  z: { letters: "z" },
  s: { letters: "s" },
  d: { letters: "d" },
  t: { letters: "t" },
  ɛ: { letters: "e", example: "bed" },
  ŋ: { letters: "ng" },
  ɹ: { letters: "r" },
  ɚ: { letters: "er" },
  uː: { letters: "oo" },
  oʊ: { letters: "o", example: "go" },
  eɪ: { letters: "ay", example: "day" },
  aɪ: { letters: "i", example: "my" },
  aʊ: { letters: "ow", example: "now" },
  æ: { letters: "a", example: "cat" },
  ɑː: { letters: "a", example: "father" },
  ʌ: { letters: "u", example: "cup" },
  ə: { letters: "uh" },
  // Vowel + r: the model and the backend treat these as one sound.
  ɛɹ: { letters: "air", example: "share" },
  ɑːɹ: { letters: "ar", example: "star" },
  ɪɹ: { letters: "eer", example: "here" },
  ɔːɹ: { letters: "or", example: "more" },
  ʊɹ: { letters: "oor", example: "tour" },
};

/** Letters only, e.g. "th". Falls back to the symbol for anything unmapped. */
export function soundLetters(ipa: string): string {
  return NAMES[ipa]?.letters ?? ipa;
}

/** Letters with an example where needed, e.g. "th (as in this)". */
export function soundName(ipa: string): string {
  const n = NAMES[ipa];
  if (!n) return ipa;
  return n.example ? `${n.letters} (as in ${n.example})` : n.letters;
}

/** A lesson's sounds as letters, without repeats: ["ð", "θ"] → "th". */
export function lessonLetters(sounds: string[]): string {
  return [...new Set(sounds.map(soundLetters))].join(" / ");
}
