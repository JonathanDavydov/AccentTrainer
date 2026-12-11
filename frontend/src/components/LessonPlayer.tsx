"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { USE_MOCK_ANALYZE } from "@/lib/analyzeAttempt";
import type { Lesson, Unit } from "@/lib/course";
import { recordLesson } from "@/lib/progress";
import { playSfx } from "@/lib/sfx";
import { lessonLetters } from "@/lib/soundNames";
import { IntroCard } from "./exercises/IntroCard";
import { ListenExercise } from "./exercises/ListenExercise";
import { SayExercise } from "./exercises/SayExercise";
import { CloseIcon } from "./Icons";
import { LessonComplete } from "./LessonComplete";

const XP_LESSON_BONUS = 10;

interface Props {
  unit: Unit;
  lesson: Lesson;
  nextLessonId: string | null;
}

export function LessonPlayer({ unit, lesson, nextLessonId }: Props) {
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [xp, setXp] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [done, setDone] = useState(false);
  const [streak, setStreak] = useState(0);

  const total = lesson.exercises.length;
  const scored = lesson.exercises.filter((e) => e.kind !== "intro").length;
  const exercise = lesson.exercises[index];

  function next(earned: number, wasFirstTry: boolean) {
    const counts = exercise.kind !== "intro";
    const newXp = xp + earned;
    const newFirst = firstTry + (counts && wasFirstTry ? 1 : 0);
    setXp(newXp);
    setFirstTry(newFirst);
    if (index === total - 1) {
      const p = recordLesson(lesson.id, newXp + XP_LESSON_BONUS, scored ? newFirst / scored : 1);
      setXp(newXp + XP_LESSON_BONUS);
      setStreak(p.streak);
      setDone(true);
      playSfx("complete");
    } else {
      setIndex(index + 1);
    }
  }

  function restart() {
    setIndex(0);
    setXp(0);
    setFirstTry(0);
    setDone(false);
    setRun(run + 1);
  }

  if (done) {
    return (
      <LessonComplete unit={unit} lesson={lesson} xp={xp} firstTry={firstTry} scored={scored} streak={streak} nextLessonId={nextLessonId} onRestart={restart} />
    );
  }

  return (
    <div className="flex flex-1 flex-col bg-[linear-gradient(180deg,var(--tint)_0%,var(--bg)_45%)]" style={{ "--tint": unit.tint } as CSSProperties}>
      <div className="mx-auto flex w-full max-w-xl items-center gap-4 px-4 pt-6">
        <Link href="/" aria-label="Quit lesson" className="grid size-10 place-items-center rounded-xl text-ink-soft hover:bg-line/60 hover:text-ink">
          <CloseIcon />
        </Link>
        <div
          className="h-4 flex-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label={`${index} of ${total} done`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index}
        >
          <div
            className="h-full rounded-full bg-ok shadow-[inset_0_-4px_0_rgb(0_0_0/0.12)] transition-[width] duration-500 ease-out"
            style={{ width: `${Math.max(index / total, 0.04) * 100}%` }}
          />
        </div>
        <span className="rounded-xl px-2.5 py-1 text-lg font-black text-white" style={{ background: unit.color }} title={`${unit.title}: ${lesson.title}`}>
          {lessonLetters(unit.sounds)}
        </span>
      </div>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-8">
        {exercise.kind === "intro" && <IntroCard key={`${run}-${index}`} unit={unit} onDone={() => next(0, false)} />}
        {exercise.kind === "listen" && <ListenExercise key={`${run}-${index}`} unit={unit} options={exercise.options} answer={exercise.answer} onDone={next} />}
        {exercise.kind === "say" && <SayExercise key={`${run}-${index}`} unit={unit} text={exercise.text} onDone={next} />}
        {USE_MOCK_ANALYZE && exercise.kind === "say" && <p className="mt-6 text-sm text-ink-soft">Demo mode: results are simulated, not from the speech model.</p>}
      </main>
    </div>
  );
}
