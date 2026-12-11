"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { analyzeAttempt, USE_MOCK_ANALYZE } from "@/lib/analyzeAttempt";
import { judge, type Judgement } from "@/lib/judge";
import type { Lesson } from "@/lib/lessons";
import { recordLesson } from "@/lib/progress";
import { playSfx } from "@/lib/sfx";
import { lessonLetters } from "@/lib/soundNames";
import { speak } from "@/lib/speech";
import { useRecorder } from "@/lib/useRecorder";
import { FeedbackSheet } from "./FeedbackSheet";
import { CloseIcon, MicIcon, SlowIcon, SpeakerIcon, StopIcon } from "./Icons";
import { LessonComplete } from "./LessonComplete";
import { Waveform } from "./Waveform";
import { WordDisplay } from "./WordDisplay";

type Phase = "ready" | "analyzing" | "feedback" | "done";

const XP_FIRST_TRY = 10;
const XP_LATER = 5;
const XP_LESSON_BONUS = 10;

interface Props {
  lesson: Lesson;
  nextLessonId: string | null;
}

export function LessonPlayer({ lesson, nextLessonId }: Props) {
  const [index, setIndex] = useState(0);
  const [tries, setTries] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [judgement, setJudgement] = useState<Judgement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [xp, setXp] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [streak, setStreak] = useState(0);

  const item = lesson.items[index];
  const total = lesson.items.length;
  const letters = lessonLetters(lesson.sounds);
  const passed = phase === "feedback" && !!judgement?.passed;
  const wordsDone = index + (passed ? 1 : 0);

  const submit = useCallback(
    async (audio: Blob) => {
      const attempt = tries + 1;
      setTries(attempt);
      setPhase("analyzing");
      setError(null);
      try {
        const result = await analyzeAttempt({ audio, item, sounds: lesson.sounds, attempt, l1: "spanish" });
        const j = judge(result, lesson, item);
        setJudgement(j);
        setPhase("feedback");
        playSfx(j.passed ? "pass" : "miss");
      } catch {
        setError("Couldn't check your recording. Make sure the backend is running, then try again.");
        setPhase("ready");
      }
    },
    [tries, item, lesson],
  );

  const recorder = useRecorder(submit);
  const recording = recorder.state === "recording";

  function advance(earned: number, wasFirstTry: boolean) {
    recorder.stopPlayback();
    const newXp = xp + earned;
    const newFirst = firstTry + (wasFirstTry ? 1 : 0);
    if (index === total - 1) {
      const p = recordLesson(lesson.id, newXp + XP_LESSON_BONUS, newFirst / total);
      setXp(newXp + XP_LESSON_BONUS);
      setFirstTry(newFirst);
      setStreak(p.streak);
      setPhase("done");
      playSfx("complete");
      return;
    }
    setXp(newXp);
    setFirstTry(newFirst);
    setIndex(index + 1);
    setTries(0);
    setJudgement(null);
    setPhase("ready");
  }

  function primary() {
    if (!judgement) return;
    if (judgement.passed) {
      advance(tries === 1 ? XP_FIRST_TRY : XP_LATER, tries === 1);
    } else {
      recorder.stopPlayback();
      setJudgement(null);
      setPhase("ready");
    }
  }

  function toggleMic() {
    if (recording) recorder.stop();
    else if (phase === "ready") void recorder.start();
  }

  function restart() {
    setIndex(0);
    setTries(0);
    setXp(0);
    setFirstTry(0);
    setJudgement(null);
    setPhase("ready");
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input")) return;
      if (e.code === "Space" && (phase === "ready" || recording)) {
        e.preventDefault();
        toggleMic();
      } else if (e.key === "Enter" && phase === "feedback") {
        primary();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (phase === "done") {
    return <LessonComplete lesson={lesson} xp={xp} firstTry={firstTry} total={total} streak={streak} nextLessonId={nextLessonId} onRestart={restart} />;
  }

  const status = recording
    ? "Listening… tap to stop"
    : phase === "analyzing"
      ? "Checking your sounds…"
      : phase === "feedback"
        ? ""
        : "Tap the mic and say the word";

  return (
    <div className="flex flex-1 flex-col" style={{ "--lesson": lesson.color } as CSSProperties}>
      <div className="mx-auto flex w-full max-w-xl items-center gap-4 px-4 pt-6">
        <Link href="/" aria-label="Quit lesson" className="grid size-10 place-items-center rounded-xl text-ink-soft hover:bg-line/60 hover:text-ink">
          <CloseIcon />
        </Link>
        <div
          className="h-4 flex-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label={`${wordsDone} of ${total} words done`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={wordsDone}
        >
          <div
            className="h-full rounded-full bg-ok shadow-[inset_0_-4px_0_rgb(0_0_0/0.12)] transition-[width] duration-500 ease-out"
            style={{ width: `${Math.max(wordsDone / total, 0.04) * 100}%` }}
          />
        </div>
        <span className="rounded-xl px-2.5 py-1 text-lg font-black text-white" style={{ background: lesson.color }} title={lesson.title}>
          {letters}
        </span>
      </div>

      <main className={`mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-8 px-4 py-8 ${phase === "feedback" ? "pb-72" : ""}`}>
        <p className="text-lg font-extrabold text-ink-soft">
          Say this word, watching the <span style={{ color: lesson.color }}>“{letters}”</span>
        </p>

        <WordDisplay lesson={lesson} item={item} marks={phase === "feedback" ? (judgement?.marks ?? null) : null} celebrate={passed} />

        <div className="flex gap-3">
          <button onClick={() => speak(item.text)} className="btn-ghost grid size-14 place-items-center rounded-2xl text-brand" aria-label={`Hear “${item.text}”`} title="Hear it">
            <SpeakerIcon />
          </button>
          <button onClick={() => speak(item.text, 0.45)} className="btn-ghost grid size-14 place-items-center rounded-2xl text-brand" aria-label={`Hear “${item.text}” slowly`} title="Hear it slowly">
            <SlowIcon />
          </button>
        </div>

        <div className="w-full max-w-sm">
          <Waveform levels={recorder.levels} recording={recording} playProgress={recorder.playProgress} color={lesson.color} />
        </div>

        <div className="flex flex-col items-center gap-3">
          <button
            onClick={toggleMic}
            disabled={phase === "analyzing" || phase === "feedback"}
            aria-label={recording ? "Stop recording" : "Start recording"}
            className={`btn-3d relative isolate grid size-24 place-items-center rounded-full text-white ${recording ? "mic-ring" : ""}`}
            style={
              (recording
                ? { "--face": "var(--bad)", "--edge": "var(--bad-edge)" }
                : phase === "ready"
                  ? { "--face": lesson.color, "--edge": lesson.edge }
                  : {}) as CSSProperties
            }
          >
            {recording ? <StopIcon /> : <MicIcon />}
          </button>
          <p className="min-h-6 font-bold text-ink-soft" aria-live="polite">
            {status}
          </p>
          {(error || recorder.error) && <p className="max-w-sm text-center font-bold text-bad">{error ?? recorder.error}</p>}
        </div>

        {USE_MOCK_ANALYZE && <p className="text-sm text-ink-soft">Demo mode: results are simulated, not from the speech model.</p>}
      </main>

      {phase === "feedback" && judgement && (
        <FeedbackSheet
          judgement={judgement}
          lesson={lesson}
          tries={tries}
          playing={recorder.playing}
          canPlay={!!recorder.audioUrl}
          onPrimary={primary}
          onSkip={() => advance(0, false)}
          onPlay={recorder.playing ? recorder.stopPlayback : recorder.play}
        />
      )}
    </div>
  );
}
