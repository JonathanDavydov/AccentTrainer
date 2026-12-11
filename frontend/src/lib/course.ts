// [brackets] mark the letters that spell the unit's sound. Every bracket must match one
// target sound in the backend's espeak output for that word (checked by a script).

export type Exercise =
  | { kind: "intro" }
  | { kind: "listen"; options: [string, string]; answer: 0 | 1 }
  | { kind: "say"; text: string };

export type LessonKind = "intro" | "words" | "pairs" | "sentences" | "review";

export interface Lesson {
  id: string;
  title: string;
  kind: LessonKind;
  exercises: Exercise[];
}

export interface Unit {
  id: string;
  title: string;
  summary: string;
  sounds: string[];
  tipIds: string[];
  strict?: boolean;
  color: string;
  edge: string;
  tint: string;
  example: string;
  words: string[];
  pairs: [string, string][];
  sentences: string[];
  lessons: Lesson[];
}

type UnitContent = Omit<Unit, "lessons">;

const CONTENT: UnitContent[] = [
  {
    id: "th",
    title: "The two th sounds",
    summary: "“this” becomes “dis”, “think” becomes “tink”",
    sounds: ["ð", "θ"],
    tipIds: ["th_voiced", "th_voiceless"],
    color: "#7b5cff",
    edge: "#5a3fd6",
    tint: "#efeaff",
    example: "this",
    words: ["[th]is", "[th]ink", "mo[th]er", "[th]ree", "[th]ank", "ba[th]", "[th]ey", "wi[th]"],
    pairs: [["dare", "[th]ere"], ["tin", "[th]in"], ["tree", "[th]ree"], ["day", "[th]ey"]],
    sentences: ["[Th]is is my mo[th]er.", "I [th]ink [th]ey are bo[th] here.", "[Th]ank you for [th]e [th]ree books."],
  },
  {
    id: "short-i",
    title: "Ship, not sheep",
    summary: "“ship” sounds like “sheep”, “sit” like “seat”",
    sounds: ["ɪ"],
    tipIds: ["short_i"],
    strict: true,
    color: "#0f9d9a",
    edge: "#0b7472",
    tint: "#e2f6f5",
    example: "ship",
    words: ["s[i]t", "l[i]p", "f[i]sh", "b[i]g", "h[i]t", "m[i]lk", "k[i]d", "w[i]n"],
    pairs: [["seat", "s[i]t"], ["sheep", "sh[i]p"], ["heat", "h[i]t"], ["feet", "f[i]t"]],
    sentences: ["[I]t [i]s a b[i]g f[i]sh.", "The k[i]d w[i]ll w[i]n.", "M[i]lk [i]s [i]n the t[i]n."],
  },
  {
    id: "sh",
    title: "Share, not chair",
    summary: "“share” becomes “chair”, “shop” becomes “chop”",
    sounds: ["ʃ"],
    tipIds: ["sh_vs_ch"],
    color: "#e8692a",
    edge: "#b94d18",
    tint: "#fdeee5",
    example: "share",
    words: ["[sh]are", "[sh]oe", "[sh]op", "wa[sh]", "[sh]ip", "fi[sh]", "[sh]eep", "pu[sh]"],
    pairs: [["chair", "[sh]are"], ["chop", "[sh]op"], ["watch", "wa[sh]"], ["cheap", "[sh]eep"]],
    sentences: ["[Sh]e [sh]ops for [sh]oes.", "Wa[sh] the fi[sh] now.", "Pu[sh] the [sh]ip out."],
  },
  {
    id: "v",
    title: "Vote, not boat",
    summary: "“vote” becomes “boat”, “very” becomes “berry”",
    sounds: ["v"],
    tipIds: ["v_vs_b"],
    color: "#d9467a",
    edge: "#ad2f5c",
    tint: "#fce8ef",
    example: "vote",
    words: ["[v]ote", "[v]ery", "[v]an", "lo[v]e", "[v]est", "gi[v]e", "[v]oice", "ha[v]e"],
    pairs: [["boat", "[v]ote"], ["berry", "[v]ery"], ["ban", "[v]an"], ["best", "[v]est"]],
    sentences: ["I lo[v]e my [v]an [v]ery much.", "Gi[v]e me fi[v]e minutes.", "[V]ote with your [v]oice."],
  },
  {
    id: "z",
    title: "Zoo, not sue",
    summary: "“zoo” becomes “sue”, “is” loses its buzz",
    sounds: ["z"],
    tipIds: ["z_vs_s"],
    color: "#2f7de1",
    edge: "#1f5fb3",
    tint: "#e5effc",
    example: "zoo",
    words: ["[z]oo", "[z]ip", "i[s]", "ea[s]y", "[z]ero", "no[s]e", "bu[s]y", "ro[s]e"],
    pairs: [["sue", "[z]oo"], ["sip", "[z]ip"], ["ice", "eye[s]"], ["price", "pri[z]e"]],
    sentences: ["The [z]ebra i[s] at the [z]oo.", "My no[s]e i[s] cold.", "It i[s] ea[s]y to [z]ip."],
  },
  {
    id: "j",
    title: "Jet, not yet",
    summary: "“jet” becomes “yet”, “job” becomes “yob”",
    sounds: ["dʒ"],
    tipIds: ["j_vs_y"],
    color: "#c99a06",
    edge: "#9a7500",
    tint: "#fbf3da",
    example: "jet",
    words: ["[j]et", "[j]ob", "[j]ust", "[j]am", "[j]oke", "a[g]e", "pa[g]e", "[j]uice"],
    pairs: [["yet", "[j]et"], ["yell", "[j]ell"], ["yam", "[j]am"], ["yolk", "[j]oke"]],
    sentences: ["[J]ust a [j]ar of [j]am.", "Her [j]ob is a [j]oke.", "Drink the [j]uice."],
  },
  {
    id: "s-cluster",
    title: "School, not eschool",
    summary: "an extra “e” sneaks in: “eschool”, “espeak”",
    sounds: ["s"],
    tipIds: ["s_cluster_e"],
    color: "#9b4dca",
    edge: "#7834a3",
    tint: "#f3e9fa",
    example: "school",
    words: ["[s]chool", "[s]peak", "[s]tar", "[S]pain", "[s]tudent", "[s]mile", "[s]now", "[s]port"],
    pairs: [["eschool", "[s]chool"], ["espeak", "[s]peak"], ["estar", "[s]tar"], ["Espain", "[S]pain"]],
    sentences: ["[S]tudents [s]tudy at [s]chool.", "I [s]peak [S]panish.", "[S]tart [s]low and [s]mile."],
  },
];

export const plain = (text: string) => text.replace(/[[\]]/g, "");

function buildLessons(u: UnitContent): Lesson[] {
  const listen = (i: number, answer: 0 | 1): Exercise => ({
    kind: "listen",
    options: [plain(u.pairs[i][0]), plain(u.pairs[i][1])],
    answer,
  });
  const say = (text: string): Exercise => ({ kind: "say", text });
  const w = u.words.map(say);
  const p = u.pairs.map(([, right]) => say(right));
  const s = u.sentences.map(say);
  return [
    { id: `${u.id}-1`, title: "Meet the sound", kind: "intro", exercises: [{ kind: "intro" }, listen(0, 1), w[0], listen(1, 0), w[1], w[2]] },
    { id: `${u.id}-2`, title: "Words", kind: "words", exercises: [w[3], w[4], listen(2, 1), w[5], w[6]] },
    { id: `${u.id}-3`, title: "Pairs", kind: "pairs", exercises: [listen(0, 0), p[0], listen(1, 1), p[1], listen(3, 0), p[3]] },
    { id: `${u.id}-4`, title: "Sentences", kind: "sentences", exercises: [s[0], s[1], s[2]] },
    { id: `${u.id}-5`, title: "Unit review", kind: "review", exercises: [listen(2, 0), w[7], p[2], listen(3, 1), s[0], w[0]] },
  ];
}

export const UNITS: Unit[] = CONTENT.map((u) => ({ ...u, lessons: buildLessons(u) }));

export const ALL_LESSONS = UNITS.flatMap((unit) => unit.lessons.map((lesson, index) => ({ unit, lesson, index })));

export function findLesson(id: string) {
  return ALL_LESSONS.find((x) => x.lesson.id === id);
}

export function nextLessonId(id: string): string | null {
  const i = ALL_LESSONS.findIndex((x) => x.lesson.id === id);
  return ALL_LESSONS[i + 1]?.lesson.id ?? null;
}

export interface Segment {
  text: string;
  target: boolean;
}

/** One entry per spoken word, split into plain and target segments. */
export function segmentWords(text: string): Segment[][] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const segs: Segment[] = [];
      const re = /\[([^\]]+)\]|([^[]+)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(word))) segs.push(m[1] ? { text: m[1], target: true } : { text: m[2], target: false });
      return segs;
    });
}
