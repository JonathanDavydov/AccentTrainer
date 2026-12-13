import type { Metadata } from "next";
import Link from "next/link";
import { LockIcon } from "@/components/Icons";
import { UNITS } from "@/lib/course";
import { COURSES } from "@/lib/courses";

export const metadata: Metadata = { title: "Courses · AccentTrainer" };

const lessonCount = UNITS.reduce((n, u) => n + u.lessons.length, 0);

export default function CoursesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Courses</h1>
        <p className="mt-2 max-w-[60ch] text-ink-soft">Each course trains the English sounds that speakers of one language mix up most.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {COURSES.map((c) => (
          <li key={c.id}>
            {c.available ? (
              <Link href="/" className="flex items-center gap-4 rounded-2xl border border-brand bg-surface p-4">
                <span className="grid min-w-20 place-items-center font-display text-xl font-extrabold text-highlight">{c.native}</span>
                <span className="flex-1">
                  <span className="block font-display text-lg font-bold">English for {c.from} speakers</span>
                  <span className="block text-sm text-ink-soft">
                    {UNITS.length} sounds, {lessonCount} lessons
                  </span>
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-4 rounded-2xl border border-line p-4 text-ink-soft" aria-label={`English for ${c.from} speakers, coming soon`}>
                <span className="grid min-w-20 place-items-center font-display text-xl font-extrabold">{c.native}</span>
                <span className="flex-1">
                  <span className="block font-display text-lg font-bold">English for {c.from} speakers</span>
                  <span className="block text-sm">Coming soon</span>
                </span>
                <LockIcon className="size-5 shrink-0" />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
