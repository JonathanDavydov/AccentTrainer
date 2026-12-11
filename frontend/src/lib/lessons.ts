// Phonemes must match what the backend's espeak produces for each word.

export interface LessonItem {
  text: string;
  phonemes: string[][];
  letters: string[][];
}

export interface Lesson {
  id: string;
  title: string;
  sounds: string[];
  tipIds: string[];
  /** Count "close" as a miss: in "Ship, not sheep" the near-miss vowel is the mistake. */
  strict?: boolean;
  summary: string;
  color: string;
  edge: string;
  items: LessonItem[];
}

export const LESSONS: Lesson[] = [
  {
    id: "th",
    title: "The two th sounds",
    sounds: ["ð", "θ"],
    tipIds: ["th_voiced", "th_voiceless"],
    summary: '"this" becomes "dis", "think" becomes "tink"',
    color: "#7b5cff",
    edge: "#5a3fd6",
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
    tipIds: ["short_i"],
    strict: true,
    summary: '"ship" sounds like "sheep", "sit" like "seat"',
    color: "#0f9d9a",
    edge: "#0b7472",
    items: [
      { text: "sit", phonemes: [["s", "ɪ", "t"]], letters: [["s", "i", "t"]] },
      { text: "lip", phonemes: [["l", "ɪ", "p"]], letters: [["l", "i", "p"]] },
      { text: "fish", phonemes: [["f", "ɪ", "ʃ"]], letters: [["f", "i", "sh"]] },
      { text: "big", phonemes: [["b", "ɪ", "ɡ"]], letters: [["b", "i", "g"]] },
    ],
  },
  {
    id: "sh",
    title: "Share, not chair",
    sounds: ["ʃ"],
    tipIds: ["sh_vs_ch"],
    summary: '"share" becomes "chair", "shop" becomes "chop"',
    color: "#e8692a",
    edge: "#b94d18",
    items: [
      { text: "share", phonemes: [["ʃ", "ɛɹ"]], letters: [["sh", "are"]] },
      { text: "shoe", phonemes: [["ʃ", "uː"]], letters: [["sh", "oe"]] },
      { text: "shop", phonemes: [["ʃ", "ɑː", "p"]], letters: [["sh", "o", "p"]] },
      { text: "wash", phonemes: [["w", "ɑː", "ʃ"]], letters: [["w", "a", "sh"]] },
    ],
  },
  {
    id: "v",
    title: "Vote, not boat",
    sounds: ["v"],
    tipIds: ["v_vs_b"],
    summary: '"vote" becomes "boat", "very" becomes "berry"',
    color: "#d9467a",
    edge: "#ad2f5c",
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
    tipIds: ["z_vs_s"],
    summary: '"zoo" becomes "sue", "is" loses its buzz',
    color: "#2f7de1",
    edge: "#1f5fb3",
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
    tipIds: ["j_vs_y"],
    summary: '"jet" becomes "yet", "job" becomes "yob"',
    color: "#c99a06",
    edge: "#9a7500",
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
    tipIds: ["s_cluster_e"],
    summary: 'an extra "e" sneaks in: "eschool", "espeak"',
    color: "#9b4dca",
    edge: "#7834a3",
    items: [
      { text: "school", phonemes: [["s", "k", "uː", "l"]], letters: [["s", "ch", "oo", "l"]] },
      { text: "speak", phonemes: [["s", "p", "iː", "k"]], letters: [["s", "p", "ea", "k"]] },
      { text: "star", phonemes: [["s", "t", "ɑːɹ"]], letters: [["s", "t", "ar"]] },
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

/** Is this position in the word one of the lesson's sounds? (s-cluster: only a word-initial s.) */
export function isTargetPosition(lesson: Lesson, word: string[], pi: number): boolean {
  if (!lesson.sounds.includes(word[pi])) return false;
  return lesson.id !== "s-cluster" || pi === 0;
}
