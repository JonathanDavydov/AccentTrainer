import type { CSSProperties } from "react";
import type { PhonemeResult } from "@/lib/api";
import type { Judgement } from "@/lib/judge";
import type { Lesson } from "@/lib/lessons";
import { lessonLetters, soundLetters, soundName } from "@/lib/soundNames";
import { speak } from "@/lib/speech";
import { getTip } from "@/lib/tips";
import { CheckIcon, PlayIcon } from "./Icons";

const TONE = {
  ok: { bg: "var(--ok-bg)", ink: "var(--ok-edge)", face: "var(--ok)", edge: "var(--ok-edge)" },
  close: { bg: "var(--close-bg)", ink: "#8a5a00", face: "var(--close)", edge: "var(--close-edge)" },
  wrong: { bg: "var(--bad-bg)", ink: "var(--bad-edge)", face: "var(--bad)", edge: "var(--bad-edge)" },
  unclear: { bg: "var(--bad-bg)", ink: "var(--bad-edge)", face: "var(--bad)", edge: "var(--bad-edge)" },
};

function describeMiss(p: PhonemeResult | null, lesson: Lesson): string {
  const target = p?.expected ? soundLetters(p.expected) : lessonLetters(lesson.sounds);
  if (!p) return `Your “${target}” didn't come through.`;
  if (p.status === "extra") return `We heard an extra “${soundLetters(p.heard ?? "")}” sound before the “s”.`;
  if (p.status === "missing") return `We didn't hear the “${target}”.`;
  return `We heard “${soundName(p.heard ?? "")}” instead of “${target}”.`;
}

interface Props {
  judgement: Judgement;
  lesson: Lesson;
  tries: number;
  playing: boolean;
  canPlay: boolean;
  onPrimary: () => void;
  onSkip: () => void;
  onPlay: () => void;
}

export function FeedbackSheet({ judgement, lesson, tries, playing, canPlay, onPrimary, onSkip, onPlay }: Props) {
  const { verdict, focus, passed } = judgement;
  const tone = TONE[verdict];
  const target = focus?.expected ? soundLetters(focus.expected) : lessonLetters(lesson.sounds);
  const tip = verdict === "wrong" || verdict === "close" ? getTip(focus?.tip_id ?? null) : undefined;

  const title = { ok: "Nice!", close: "Almost!", wrong: "Not quite", unclear: "We couldn't catch that" }[verdict];
  const line = {
    ok: `That “${target}” came through clearly.`,
    close: `Your “${target}” is close. Good enough to move on.`,
    wrong: describeMiss(focus, lesson),
    unclear: "Say the whole word, a little louder and closer to the mic.",
  }[verdict];

  return (
    <div className="sheet-up fixed inset-x-0 bottom-0 z-20 border-t-2" style={{ background: tone.bg, borderColor: tone.face }} role="status" aria-live="polite">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-5 pb-6">
        <div className="flex items-start gap-3">
          {passed && (
            <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full text-white" style={{ background: tone.face }}>
              <CheckIcon />
            </span>
          )}
          <div style={{ color: tone.ink }}>
            <h2 className="text-2xl font-black">{title}</h2>
            <p className="text-lg font-bold">{line}</p>
          </div>
        </div>

        {tip && (
          <div className="rounded-2xl bg-surface/70 p-4">
            <p className="leading-snug">{tip.how}</p>
            {verdict === "wrong" && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-ink-soft">Hear the difference:</span>
                {tip.pairs.map(([no, yes]) => (
                  <span key={yes} className="flex overflow-hidden rounded-xl border-2 border-line-strong bg-surface text-sm font-extrabold">
                    <button onClick={() => speak(no)} className="px-3 py-1.5 text-ink-soft line-through decoration-2">
                      {no}
                    </button>
                    <button onClick={() => speak(yes)} className="border-l-2 border-line-strong px-3 py-1.5 text-ok-edge">
                      {yes}
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onPlay}
            disabled={!canPlay}
            className="btn-ghost flex items-center gap-2 rounded-2xl px-4 py-3 font-extrabold disabled:opacity-50"
            aria-pressed={playing}
          >
            <PlayIcon className="size-5" />
            {playing ? "Playing…" : "Hear my try"}
          </button>
          {!passed && tries >= 3 && (
            <button onClick={onSkip} className="px-2 py-3 font-extrabold text-ink-soft underline-offset-4 hover:underline">
              Skip this word
            </button>
          )}
          <button
            onClick={onPrimary}
            autoFocus
            className="btn-3d ml-auto min-w-40 rounded-2xl px-6 py-3 text-lg font-black text-white"
            style={{ "--face": tone.face, "--edge": tone.edge } as CSSProperties}
          >
            {passed ? "Continue" : "Try again"}
          </button>
        </div>
      </div>
    </div>
  );
}
