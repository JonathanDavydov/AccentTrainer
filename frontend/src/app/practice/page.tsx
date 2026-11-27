import type { Metadata } from "next";
import Link from "next/link";
import { LESSONS } from "@/lib/lessons";
import { lessonLetters } from "@/lib/soundNames";
import { LessonBadge } from "@/components/LessonBadge";

export const metadata: Metadata = { title: "Practice · AccentTrainer" };

export default function PracticePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Pick a sound</h1>
        <p className="mt-2 max-w-[60ch] text-ink-soft">
          Each lesson trains one sound Spanish speakers often swap. Say four words; once a word sounds right, you move on to the next.
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2">
        {LESSONS.map((lesson, i) => (
          <li key={lesson.id}>
            <Link
              href={`/practice/${lesson.id}`}
              className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 hover:border-brand"
            >
              <span className="grid min-w-16 place-items-center font-display text-2xl font-extrabold text-highlight">{lessonLetters(lesson.sounds)}</span>
              <span className="flex-1">
                <span className="block text-sm text-ink-soft">Lesson {i + 1}</span>
                <span className="block font-display text-lg font-bold">{lesson.title}</span>
                <span className="block text-sm text-ink-soft">{lesson.summary}</span>
              </span>
              <LessonBadge lessonId={lesson.id} />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
