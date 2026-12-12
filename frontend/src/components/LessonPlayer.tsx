"use client";

import Link from "next/link";
import { useState } from "react";
import { USE_MOCK_ANALYZE } from "@/lib/analyzeAttempt";
import type { Lesson, Unit } from "@/lib/course";
import { recordLesson } from "@/lib/progress";
import { playSfx } from "@/lib/sfx";
import { lessonLetters } from "@/lib/soundNames";
import { IntroCard } from "./exercises/IntroCard";
import { ListenExercise } from "./exercises/ListenExercise";
import { SayExercise } from "./exercises/SayExercise";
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
    const newXp = xp + earned;
    const newFirst = firstTry + (exercise.kind !== "intro" && wasFirstTry ? 1 : 0);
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
    return <LessonComplete unit={unit} lesson={lesson} xp={xp} firstTry={firstTry} scored={scored} streak={streak} nextLessonId={nextLessonId} onRestart={restart} />;
  }

  const key = `${run}-${index}`;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-3 text-sm text-ink-soft">
        <Link href="/" className="font-bold hover:text-ink">
          ← Lessons
        </Link>
        <span className="hidden sm:inline">
          {unit.title}: {lesson.title}
        </span>
        <span className="mr-3 ml-auto text-3xl font-bold text-secondary-300/70">{lessonLetters(unit.sounds)}</span>
      </div>
      <div className="mt-[calc(1.5in-2rem)]">
        {exercise.kind === "intro" && <IntroCard key={key} unit={unit} index={index} total={total} onDone={() => next(0, false)} />}
        {exercise.kind === "listen" && <ListenExercise key={key} options={exercise.options} answer={exercise.answer} index={index} total={total} onDone={next} />}
        {exercise.kind === "say" && <SayExercise key={key} unit={unit} text={exercise.text} index={index} total={total} onDone={next} />}
      </div>
      {USE_MOCK_ANALYZE && <p className="text-sm text-ink-soft">Demo mode: results are simulated, not from the speech model.</p>}
    </div>
  );
}
