"use client";

import { useState } from "react";
import Link from "next/link";
import type { AnalyzeResponse } from "@/lib/api";
import { analyzeAttempt, USE_MOCK_ANALYZE } from "@/lib/analyzeAttempt";
import { PASS_SCORE, type Lesson } from "@/lib/lessons";
import { saveLessonResult } from "@/lib/progress";
import { speak } from "@/lib/speech";
import { useRecorder } from "@/lib/useRecorder";
import { Feedback } from "./Feedback";
import { lessonLetters } from "@/lib/soundNames";
import { UnderlinedWord } from "./UnderlinedWord";
import { Waveform } from "./Waveform";

type Phase = "ready" | "analyzing" | "feedback" | "done";

interface Props {
  lesson: Lesson;
  nextLessonId: string | null;
}

/**
 * The practice loop for one lesson:
 * show a word → record → analyze → feedback → retry (score ≤ 0.7) or next word → lesson summary.
 */
export function LessonPlayer({ lesson, nextLessonId }: Props) {
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0); // tries on the current word
  const [phase, setPhase] = useState<Phase>("ready");
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [best, setBest] = useState<number[]>([]); // best score per word
  const [tries, setTries] = useState<number[]>([]); // tries per word

  const item = lesson.items[index];
  const isLastItem = index === lesson.items.length - 1;
  const passed = result !== null && result.overall > PASS_SCORE;

  async function submit(audio: Blob | null) {
    const n = attempt + 1;
    setAttempt(n);
    setPhase("analyzing");
    setError(null);
    try {
      const r = await analyzeAttempt({ audio, item, sounds: lesson.sounds, attempt: n, l1: "spanish" });
      setResult(r);
      setBest((b) => Object.assign([...b], { [index]: Math.max(b[index] ?? 0, r.overall) }));
      setTries((t) => Object.assign([...t], { [index]: n }));
      setPhase("feedback");
    } catch {
      setError("We couldn't check that recording. Is the backend running? Try again in a moment.");
      setPhase("ready");
    }
  }

  const recorder = useRecorder(submit);

  function retry() {
    setResult(null);
    setPhase("ready");
  }

  function next() {
    recorder.stopPlayback();
    if (isLastItem) {
      const finalBest = Object.assign([...best], { [index]: Math.max(best[index] ?? 0, result?.overall ?? 0) });
      saveLessonResult(lesson.id, finalBest.reduce((a, b) => a + b, 0) / lesson.items.length);
      setPhase("done");
      return;
    }
    setIndex(index + 1);
    setAttempt(0);
    setResult(null);
    setPhase("ready");
  }

  function restart() {
    setIndex(0);
    setAttempt(0);
    setResult(null);
    setBest([]);
    setTries([]);
    setPhase("ready");
  }

  if (phase === "done") {
    return <LessonSummary lesson={lesson} tries={tries} nextLessonId={nextLessonId} onRestart={restart} />;
  }

  const recording = recorder.state === "recording";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-3 text-sm text-ink-soft">
        <Link href="/practice" className="font-bold hover:text-ink">
          ← Lessons
        </Link>
        <span>·</span>
        <span>{lesson.title}</span>
        <span className="ml-auto">
          Word {index + 1} of {lesson.items.length}
        </span>
      </div>
      {/* Centred in the remaining screen height, nudged a little above the middle ("optical centre"). */}
      <section className="flex min-h-[calc(100svh-16rem)] flex-col justify-center pb-[8svh]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-4">
              <UnderlinedWord key={index} item={item} result={phase === "feedback" ? result : null} celebrate={phase === "feedback" && passed} />
              <button
                onClick={() => speak(item.text)}
                aria-label={`Hear how "${item.text}" should sound`}
                title="Hear the word"
                // White, like the word it reads out.
                className="grid size-12 shrink-0 place-items-center rounded-full border-[1.5px] border-ink/40 text-ink hover:border-ink"
              >
                <EarIcon />
              </button>
            </div>
          </div>
          <div className="min-w-24 text-center">
            <span className="block font-display text-5xl leading-none font-extrabold text-highlight">{lessonLetters(lesson.sounds)}</span>
            <small className="text-ink-soft">sound to watch</small>
          </div>
        </div>

        {/* Live waveform: moves with the voice while recording, and again when playing the attempt back. */}
        <div className="mx-[1in] mt-10">
          <Waveform levels={recorder.levels} active={recording || recorder.playing} lit={recorder.lit} />
        </div>

        {/* One row: mic, Play my attempt, status, and Try again / Next word on the right. */}
        <div className="mt-6 flex min-h-20 flex-wrap items-center gap-5">
          {/* The mic stays after an attempt: tapping it then clears the feedback and records a new try. */}
          <button
            onClick={
              recording
                ? recorder.stop
                : () => {
                    if (phase === "feedback") retry();
                    void recorder.start();
                  }
            }
            disabled={phase === "analyzing"}
            aria-label={recording ? "Stop recording" : "Start recording"}
            className={`relative grid size-20 place-items-center rounded-full text-brand-ink disabled:opacity-40 ${
              recording ? "mic-pulse bg-bad" : "bg-brand"
            }`}
          >
            <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {recording ? <rect x="7" y="7" width="10" height="10" rx="1.5" /> : <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4" /></>}
            </svg>
          </button>
          {/* Blue, like the mic and the waveform it plays back. Filled while playing; tap again to stop. */}
          <button
            onClick={recorder.playing ? recorder.stopPlayback : recorder.play}
            disabled={!recorder.audioUrl || recording}
            aria-label={recorder.playing ? "Stop playing your attempt" : "Play your attempt"}
            title={recorder.playing ? "Stop playing" : "Play your attempt"}
            className={`grid size-12 shrink-0 place-items-center rounded-full border-[1.5px] border-brand disabled:cursor-not-allowed disabled:opacity-40 ${
              recorder.playing ? "bg-brand text-brand-ink" : "text-brand hover:bg-brand/15"
            }`}
          >
            <SpeakerIcon />
          </button>
          <p className="text-ink-soft" aria-live="polite">
            {phase === "analyzing"
              ? "Listening back to your sounds…"
              : recording
                ? "Listening… tap again when you're done."
                : null}
          </p>
          {phase === "feedback" && result && (
            <button
              onClick={passed ? next : retry}
              className="ml-auto rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink hover:opacity-90"
            >
              {passed ? (isLastItem ? "Finish lesson" : "Next word") : "Try again"}
            </button>
          )}
        </div>

        {(error || recorder.error) && <p className="mt-4 font-bold text-bad">{error ?? recorder.error}</p>}

        {/* Lesson progress, doubling as the divider between the recorder and the explanation. */}
        <div className="mt-12 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${(index / lesson.items.length) * 100}%` }} />
        </div>

        {phase === "feedback" && result && (
          <Feedback result={result} />
        )}
      </section>

      {USE_MOCK_ANALYZE && (
        <p className="text-sm text-ink-soft">
          Demo mode: results are simulated (1st try is the typical mistake, 2nd is close enough to pass) until the speech model is connected.
        </p>
      )}
    </div>
  );
}

/** A speaker with sound waves. */
function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

function LessonSummary({
  lesson,
  tries,
  nextLessonId,
  onRestart,
}: {
  lesson: Lesson;
  tries: number[];
  nextLessonId: string | null;
  onRestart: () => void;
}) {
  const hardest = lesson.items
    .map((item, i) => ({ text: item.text, tries: tries[i] ?? 1 }))
    .filter((w) => w.tries > 1)
    .sort((a, b) => b.tries - a.tries);

  return (
    <section>
      <p className="text-sm text-ink-soft">Lesson complete</p>
      <h1 className="font-display text-3xl font-bold tracking-tight">{lesson.title}</h1>
      <div className="mt-6 flex flex-wrap gap-10">
        <div>
          <b className="block font-display text-5xl leading-none font-extrabold">{tries.reduce((a, b) => a + b, 0)}</b>
          <span className="text-sm text-ink-soft">tries for {lesson.items.length} words</span>
        </div>
      </div>
      <p className="mt-6 max-w-[60ch]">
        {hardest.length
          ? `Keep an ear on ${hardest.map((w) => `"${w.text}"`).join(", ")}: they took the most tries. The "${lessonLetters(lesson.sounds)}" sound gets easier with every rep.`
          : `Every word landed first time. Your "${lessonLetters(lesson.sounds)}" sound is in great shape.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {nextLessonId && (
          <Link href={`/practice/${nextLessonId}`} className="rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink hover:opacity-90">
            Next lesson
          </Link>
        )}
        <button onClick={onRestart} className="rounded-xl border-[1.5px] border-line px-5 py-3 font-bold hover:border-brand">
          Practice again
        </button>
        <Link href="/practice" className="rounded-xl border-[1.5px] border-line px-5 py-3 font-bold hover:border-brand">
          All lessons
        </Link>
      </div>
    </section>
  );
}

/** An ear: "listen to how it should sound". */
function EarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8.5a6 6 0 0 1 12 0c0 3.5-2.5 4.5-3.5 6.5S13.5 20 11 20a3 3 0 0 1-3-3" />
      <path d="M15 8.5a3 3 0 0 0-6 0c0 1.2.8 1.8 1.5 2.3" />
    </svg>
  );
}
