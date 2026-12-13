import type { AnalyzeResponse } from "@/lib/api";
import { plain, segmentWords, type Segment } from "@/lib/course";
import type { Mark } from "@/lib/judge";
import { SOUND_SPLITS } from "@/lib/soundSplits";

const BORDER: Record<Mark, string> = {
  idle: "border-line",
  ok: "border-ok",
  close: "border-close",
  wrong: "border-bad",
  missing: "border-bad",
  extra: "border-close",
};

const RANK: Record<Mark, number> = { idle: 0, ok: 1, close: 2, extra: 2, wrong: 3, missing: 3 };
const worst = (a: Mark, b: Mark) => (RANK[b] > RANK[a] ? b : a);

interface Part {
  text: string;
  /** Which segment of segmentWords() the letters come from, to look up the lesson sound's mark. */
  seg: number;
  target: boolean;
  /** How many sounds the letters spell: 0 for a silent letter or punctuation, null if we don't know the word. */
  sounds: number | null;
}

/** One part per sound ("three" → th|r|ee), from SOUND_SPLITS. Unknown words keep their plain and lesson segments. */
function partsOf(segs: Segment[]): Part[] {
  const chars = segs.flatMap((s, seg) => [...s.text].map((ch) => ({ ch, seg, target: s.target })));
  const isLetter = (ch: string) => /[A-Za-z']/.test(ch);
  const split = SOUND_SPLITS[chars.filter((c) => isLetter(c.ch)).map((c) => c.ch).join("").toLowerCase()];
  if (!split) return segs.map((s, seg) => ({ text: s.text, seg, target: s.target, sounds: null }));

  const parts: Part[] = [];
  let i = 0;
  const punctuation = () => {
    let text = "";
    while (i < chars.length && !isLetter(chars[i].ch)) text += chars[i++].ch;
    if (text) parts.push({ text, seg: chars[i - 1].seg, target: false, sounds: 0 });
  };
  for (const piece of split.split("|")) {
    punctuation();
    const silent = piece.startsWith("(");
    const letters = piece.replace(/[()+]/g, "");
    const first = chars[i];
    const text = chars.slice(i, i + letters.length).map((c) => c.ch).join("");
    i += letters.length;
    parts.push({ text, seg: first.seg, target: first.target, sounds: silent ? 0 : piece.endsWith("+") ? 2 : 1 });
  }
  punctuation();
  return parts;
}

/**
 * How each part sounded: the lesson sound takes its mark from judge(), every other sound its status from the backend.
 * An "extra" sound (the e in "eschool") marks the sound right after it.
 */
function partMarks(parts: Part[], wordMarks: Mark[] | undefined, result: AnalyzeResponse | null, wordIndex: number): Mark[] {
  const statuses: Mark[] = [];
  let extra = false;
  for (const p of result?.phonemes ?? []) {
    if (p.word_index !== wordIndex) continue;
    if (p.status === "extra") extra = true;
    else {
      statuses.push(extra ? worst(p.status, "extra") : p.status);
      extra = false;
    }
  }
  const lined = parts.every((p) => p.sounds !== null) && parts.reduce((n, p) => n + (p.sounds ?? 0), 0) === statuses.length;
  const whole = statuses.reduce<Mark>(worst, "idle");
  let k = 0;
  return parts.map((part) => {
    if (part.target) return wordMarks?.[part.seg] ?? "idle";
    if (part.sounds === 0) return "idle";
    if (!lined) return whole;
    const mine = statuses.slice(k, (k += part.sounds ?? 0));
    return mine.reduce<Mark>(worst, "idle");
  });
}

interface Props {
  text: string;
  marks?: Mark[][] | null;
  result?: AnalyzeResponse | null;
  celebrate?: boolean;
}

/**
 * The text to say, with an underline under every sound. The lesson's letters are pink.
 * After an attempt, each underline takes the colour of its sound.
 */
export function WordDisplay({ text, marks = null, result = null, celebrate = false }: Props) {
  const words = segmentWords(text);
  const sentence = words.length > 1;
  let order = 0;
  return (
    <p
      className={`flex flex-wrap justify-center gap-x-[0.3em] gap-y-3 text-center font-display font-extrabold tracking-tight ${
        sentence ? "text-4xl leading-tight sm:text-5xl" : "text-6xl leading-none sm:text-7xl"
      }`}
      aria-label={plain(text)}
    >
      {words.map((segs, wi) => {
        const parts = partsOf(segs);
        const partMark = partMarks(parts, marks?.[wi], result, wi);
        return (
          <span key={wi} className="inline-flex gap-[3px]" aria-hidden="true">
            {parts.map((part, pi) => {
              const mark = partMark[pi];
              const border =
                part.sounds === 0 ? "border-transparent" : part.target && mark === "idle" ? "border-highlight" : BORDER[mark];
              return (
                <span
                  key={pi}
                  className={`rounded-b-sm border-b-[6px] pb-2 transition-colors duration-500 ${border} ${part.target && !celebrate ? "text-highlight" : ""}`}
                >
                  {celebrate
                    ? [...part.text].map((ch, k) => (
                        <span key={k} className="letter-hop" style={{ animationDelay: `${order++ * 70}ms` }}>
                          {ch}
                        </span>
                      ))
                    : part.text}
                </span>
              );
            })}
          </span>
        );
      })}
    </p>
  );
}
