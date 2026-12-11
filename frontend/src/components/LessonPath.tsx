"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { LESSONS } from "@/lib/lessons";
import { useProgress } from "@/lib/progress";
import { lessonLetters } from "@/lib/soundNames";
import { CheckIcon } from "./Icons";

const OFFSETS = [0, 56, 84, 56, 0, -56, -84];

export function LessonPath() {
  const { lessons } = useProgress();
  const currentIndex = LESSONS.findIndex((l) => !lessons[l.id]?.completed);

  return (
    <ol className="flex flex-col items-center gap-9 pt-16 pb-16">
      {LESSONS.map((lesson, i) => {
        const done = lessons[lesson.id]?.completed ?? false;
        const current = i === currentIndex;
        return (
          <li key={lesson.id} className="flex flex-col items-center" style={{ transform: `translateX(${OFFSETS[i % OFFSETS.length]}px)` }}>
            <div className="relative">
              {current && (
                <span className="start-bubble absolute -top-12 left-1/2 rounded-xl border-2 border-line-strong bg-surface px-3 py-1 text-sm font-extrabold whitespace-nowrap text-brand">
                  Start here
                </span>
              )}
              <Link
                href={`/practice/${lesson.id}`}
                aria-label={`Lesson ${i + 1}: ${lesson.title}${done ? " (done)" : ""}`}
                className="btn-3d relative grid size-20 place-items-center rounded-full text-2xl font-black text-white"
                style={{ "--face": lesson.color, "--edge": lesson.edge } as CSSProperties}
              >
                {lessonLetters(lesson.sounds)}
                {done && (
                  <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-2 border-surface bg-ok text-white">
                    <CheckIcon className="size-4" />
                  </span>
                )}
              </Link>
            </div>
            <span className="mt-3 max-w-44 text-center leading-tight font-extrabold">{lesson.title}</span>
            <span className="max-w-48 text-center text-sm leading-snug text-ink-soft">{lesson.summary}</span>
          </li>
        );
      })}
    </ol>
  );
}
