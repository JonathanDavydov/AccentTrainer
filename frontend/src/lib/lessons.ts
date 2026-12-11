// Lessons for Spanish speakers, one per trouble sound (see CLAUDE.md "Planned lessons").
// Mock data until the backend has GET /api/lessons. Phonemes are espeak-style IPA,
// the same symbols the model returns, so they line up with AnalyzeResponse.phonemes.

export interface LessonItem {
  text: string;
  /** Expected phonemes, one array per word in `text`. */
  phonemes: string[][];
  /** The letters that spell each phoneme, same shape as `phonemes` ("this" → th|i|s). Used to colour the underline. */
  letters: string[][];
}

export interface Lesson {
  id: string;
  title: string;
  /** The sound(s) this lesson trains, shown big in the UI. */
  sounds: string[];
  /** One line on what Spanish speakers tend to do instead. */
  summary: string;
  items: LessonItem[];
}

export const LESSONS: Lesson[] = [
  {
    id: "th",
    title: "The two th sounds",
    sounds: ["ð", "θ"],
    summary: '"this" becomes "dis", "think" becomes "tink"',
    items: [
      { text: "this", phonemes: [["ð", "ɪ", "s"]], letters: [["th", "i", "s"]] },
      { text: "think", phonemes: [["θ", "ɪ", "ŋ", "k"]], letters: [["th", "i", "n", "k"]] },
      { text: "mother", phonemes: [["m", "ʌ", "ð", "ɚ"]], letters: [["m", "o", "th", "er"]] },
      { text: "three", phonemes: [["θ", "ɹ", "iː"]], letters: [["th", "r", "ee"]] },
    ],
  },
  {
    id: "short-i",
    title: "Ship, not sheep",
    sounds: ["ɪ"],
    summary: '"ship" sounds like "sheep", "fill" like "feel"',
    items: [
      { text: "sit", phonemes: [["s", "ɪ", "t"]], letters: [["s", "i", "t"]] },
      { text: "fill", phonemes: [["f", "ɪ", "l"]], letters: [["f", "i", "ll"]] }, // not "live": the backend reads it as "live music"
      { text: "fish", phonemes: [["f", "ɪ", "ʃ"]], letters: [["f", "i", "sh"]] },
      { text: "big", phonemes: [["b", "ɪ", "ɡ"]], letters: [["b", "i", "g"]] },
    ],
  },
  {
    id: "sh",
    title: "Share, not chair",
    sounds: ["ʃ"],
    summary: '"share" becomes "chair", "shop" becomes "chop"',
    items: [
      { text: "share", phonemes: [["ʃ", "ɛɹ"]], letters: [["sh", "are"]] }, // the backend treats "are" as one sound
      { text: "shoe", phonemes: [["ʃ", "uː"]], letters: [["sh", "oe"]] },
      { text: "shop", phonemes: [["ʃ", "ɑː", "p"]], letters: [["sh", "o", "p"]] },
      { text: "wash", phonemes: [["w", "ɑː", "ʃ"]], letters: [["w", "a", "sh"]] },
    ],
  },
  {
    id: "v",
    title: "Vote, not boat",
    sounds: ["v"],
    summary: '"vote" becomes "boat", "very" becomes "berry"',
    items: [
      { text: "vote", phonemes: [["v", "oʊ", "t"]], letters: [["v", "o", "te"]] },
      { text: "very", phonemes: [["v", "ɛ", "ɹ", "i"]], letters: [["v", "e", "r", "y"]] },
      { text: "van", phonemes: [["v", "æ", "n"]], letters: [["v", "a", "n"]] },
      { text: "love", phonemes: [["l", "ʌ", "v"]], letters: [["l", "o", "ve"]] },
    ],
  },
  {
    id: "z",
    title: "Zoo, not sue",
    sounds: ["z"],
    summary: '"zoo" becomes "sue", "is" loses its buzz',
    items: [
      { text: "zoo", phonemes: [["z", "uː"]], letters: [["z", "oo"]] },
      { text: "zip", phonemes: [["z", "ɪ", "p"]], letters: [["z", "i", "p"]] },
      { text: "is", phonemes: [["ɪ", "z"]], letters: [["i", "s"]] },
      { text: "easy", phonemes: [["iː", "z", "i"]], letters: [["ea", "s", "y"]] },
    ],
  },
  {
    id: "j",
    title: "Jet, not yet",
    sounds: ["dʒ"],
    summary: '"jet" becomes "yet", "job" becomes "yob"',
    items: [
      { text: "jet", phonemes: [["dʒ", "ɛ", "t"]], letters: [["j", "e", "t"]] },
      { text: "job", phonemes: [["dʒ", "ɑː", "b"]], letters: [["j", "o", "b"]] },
      { text: "just", phonemes: [["dʒ", "ʌ", "s", "t"]], letters: [["j", "u", "s", "t"]] },
      { text: "jam", phonemes: [["dʒ", "æ", "m"]], letters: [["j", "a", "m"]] },
    ],
  },
  {
    id: "s-cluster",
    title: "School, not eschool",
    sounds: ["s"],
    summary: 'an extra "e" sneaks in: "eschool", "espeak"',
    items: [
      { text: "school", phonemes: [["s", "k", "uː", "l"]], letters: [["s", "ch", "oo", "l"]] },
      { text: "speak", phonemes: [["s", "p", "iː", "k"]], letters: [["s", "p", "ea", "k"]] },
      { text: "star", phonemes: [["s", "t", "ɑːɹ"]], letters: [["s", "t", "ar"]] }, // the backend treats "ar" as one sound
      { text: "Spain", phonemes: [["s", "p", "eɪ", "n"]], letters: [["S", "p", "ai", "n"]] },
    ],
  },
];

export function getLesson(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

export function nextLesson(id: string): Lesson | undefined {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i >= 0 ? LESSONS[i + 1] : undefined;
}

/** Score needed to move on to the next word (from the practice-flow diagram). */
export const PASS_SCORE = 0.7;
