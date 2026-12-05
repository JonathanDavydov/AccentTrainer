import type { AnalyzeResponse, PhonemeStatus } from "@/lib/api";
import type { LessonItem } from "@/lib/lessons";

type Mark = PhonemeStatus | "idle";

const COLOR: Record<Mark, string> = {
  idle: "border-line",
  ok: "border-ok",
  close: "border-close",
  wrong: "border-bad",
  missing: "border-bad",
  extra: "border-close", // an added sound (the e in "eschool") is a polish hint, not a failure
};

const RANK: Record<Mark, number> = { idle: 0, ok: 1, close: 2, extra: 2, missing: 3, wrong: 3 };
const worst = (a: Mark, b: Mark) => (RANK[b] > RANK[a] ? b : a);

/**
 * For one word, the status of each letter group. An "extra" sound (e.g. the e in "eschool")
 * marks the letters right after it. If the result doesn't line up with our spelling
 * (the real model can add or drop sounds), the whole word takes its worst status.
 */
function marksForWord(letters: string[], result: AnalyzeResponse | null, wordIndex: number): Mark[] {
  if (!result) return letters.map(() => "idle");
  const sounds = result.phonemes.filter((p) => p.word_index === wordIndex);
  const marks: Mark[] = [];
  let pendingExtra = false;
  for (const p of sounds) {
    if (p.status === "extra") {
      pendingExtra = true;
      continue;
    }
    marks.push(pendingExtra ? worst(p.status, "extra") : p.status);
    pendingExtra = false;
  }
  if (marks.length === letters.length) return marks;
  const overall = sounds.reduce<Mark>((m, p) => worst(m, p.status), "ok");
  return letters.map(() => overall);
}

/**
 * The word to say, underlined. After an attempt, each part of the underline takes the colour of its sound.
 * With `celebrate`, the letters hop up one after another (the underline stays put).
 */
export function UnderlinedWord({
  item,
  result,
  celebrate = false,
}: {
  item: LessonItem;
  result: AnalyzeResponse | null;
  celebrate?: boolean;
}) {
  let order = 0; // position of each letter across the whole text, for the hop delay
  return (
    <p className="font-display text-6xl leading-none font-extrabold tracking-tight break-words sm:text-7xl">
      {item.letters.map((letters, wi) => {
        const marks = marksForWord(letters, result, wi);
        return (
          <span key={wi} className="not-first:ml-[0.3em] inline-flex gap-[3px]">
            {letters.map((chunk, ci) => (
              <span
                key={ci}
                className={`rounded-b-sm border-b-[6px] pb-2 transition-colors duration-500 ${COLOR[marks[ci]]}`}
              >
                {celebrate
                  ? [...chunk].map((ch, k) => (
                      <span key={k} className="letter-hop" style={{ animationDelay: `${order++ * 70}ms` }}>
                        {ch}
                      </span>
                    ))
                  : chunk}
              </span>
            ))}
          </span>
        );
      })}
    </p>
  );
}
