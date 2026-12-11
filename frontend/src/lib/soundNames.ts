// Learners never see IPA: each symbol becomes letters they recognise.

const NAMES: Record<string, { letters: string; example?: string }> = {
  ð: { letters: "th", example: "this" },
  θ: { letters: "th", example: "think" },
  ɪ: { letters: "i", example: "ship" },
  iː: { letters: "ee", example: "sheep" },
  i: { letters: "ee", example: "sheep" },
  ʃ: { letters: "sh" },
  tʃ: { letters: "ch" },
  dʒ: { letters: "j", example: "jet" },
  j: { letters: "y", example: "yet" },
  ʒ: { letters: "zh", example: "vision" },
  v: { letters: "v" },
  b: { letters: "b" },
  β: { letters: "soft b" },
  w: { letters: "w" },
  f: { letters: "f" },
  z: { letters: "z" },
  s: { letters: "s" },
  d: { letters: "d" },
  t: { letters: "t" },
  x: { letters: "Spanish j", example: "jota" },
  ɛ: { letters: "e", example: "bed" },
  e: { letters: "e", example: "bed" },
  ŋ: { letters: "ng" },
  ɹ: { letters: "r" },
  ɾ: { letters: "tapped r" },
  ɚ: { letters: "er" },
  ɛɹ: { letters: "air", example: "share" },
  ɑːɹ: { letters: "ar", example: "star" },
  uː: { letters: "oo" },
  u: { letters: "oo" },
  oʊ: { letters: "o", example: "go" },
  o: { letters: "o", example: "go" },
  eɪ: { letters: "ay", example: "day" },
  aɪ: { letters: "i", example: "my" },
  aʊ: { letters: "ow", example: "now" },
  æ: { letters: "a", example: "cat" },
  a: { letters: "a", example: "father" },
  ɑː: { letters: "a", example: "father" },
  ʌ: { letters: "u", example: "cup" },
  ə: { letters: "uh" },
};

export function soundLetters(ipa: string): string {
  return NAMES[ipa]?.letters ?? ipa;
}

export function soundName(ipa: string): string {
  const n = NAMES[ipa];
  if (!n) return ipa;
  return n.example ? `${n.letters} (as in ${n.example})` : n.letters;
}

export function lessonLetters(sounds: string[]): string {
  return [...new Set(sounds.map(soundLetters))].join(" / ");
}
