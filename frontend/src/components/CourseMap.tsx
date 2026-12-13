"use client";

import Link from "next/link";
import { UNITS, type Lesson } from "@/lib/course";
import { UPCOMING_UNITS } from "@/lib/courses";
import { useProgress } from "@/lib/progress";
import { lessonLetters } from "@/lib/soundNames";

function useDone() {
  const { lessons } = useProgress();
  return (id: string) => lessons[id]?.completed ?? false;
}

function useCurrentLesson(): Lesson {
  const isDone = useDone();
  return UNITS.flatMap((u) => u.lessons).find((l) => !isDone(l.id)) ?? UNITS[0].lessons[0];
}

export function StartLink() {
  const isDone = useDone();
  const current = useCurrentLesson();
  const started = UNITS.some((u) => u.lessons.some((l) => isDone(l.id)));
  return (
    <Link href={`/practice/${current.id}`} className="inline-block rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink hover:opacity-90">
      {started ? "Continue practicing" : "Start practicing"}
    </Link>
  );
}

export function CourseMap() {
  const isDone = useDone();
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-3xl font-bold tracking-tight">Pick a sound</h2>
        <p className="mt-2 max-w-[60ch] text-ink-soft">
          Each sound has five short lessons: meet the sound, words, pairs, sentences and a review.
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2">
        {UNITS.map((unit, i) => {
          const done = unit.lessons.filter((l) => isDone(l.id)).length;
          return (
            <li key={unit.id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center gap-4">
                <span className="grid min-w-16 place-items-center font-display text-2xl font-extrabold text-highlight">{lessonLetters(unit.sounds)}</span>
                <span className="flex-1">
                  <span className="block text-sm text-ink-soft">Sound {i + 1}</span>
                  <span className="block font-display text-lg font-bold">{unit.title}</span>
                  <span className="block text-sm text-ink-soft">{unit.summary}</span>
                </span>
                <span className="text-sm text-ink-soft">
                  {done}/{unit.lessons.length}
                </span>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                {unit.lessons.map((lesson) => {
                  const complete = isDone(lesson.id);
                  return (
                    <li key={lesson.id}>
                      <Link
                        href={`/practice/${lesson.id}`}
                        className={`flex items-center gap-1.5 rounded-lg border-[1.5px] px-2.5 py-1 text-sm font-bold hover:border-brand ${
                          complete ? "border-ok/50 text-ok" : "border-line text-ink"
                        }`}
                      >
                        {complete && <span aria-hidden="true">✓</span>}
                        {lesson.title}
                        {complete && <span className="sr-only">(done)</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
        {UPCOMING_UNITS.map((u) => (
          <li key={u.title} className="flex items-center gap-4 rounded-2xl border border-dashed border-line p-4 text-ink-soft">
            <span className="flex-1">
              <span className="block text-sm">Coming soon</span>
              <span className="block font-display text-lg font-bold">{u.title}</span>
              <span className="block text-sm">{u.summary}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
