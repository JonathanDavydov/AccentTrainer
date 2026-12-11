import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { LockIcon } from "@/components/Icons";
import { Sky } from "@/components/Sky";
import { UNITS } from "@/lib/course";
import { COURSES } from "@/lib/courses";

export const metadata: Metadata = { title: "Courses · AccentTrainer" };

const lessonCount = UNITS.reduce((n, u) => n + u.lessons.length, 0);

export default function CoursesPage() {
  return (
    <>
      <Sky />
      <AppHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-8 pb-40">
        <h1 className="text-3xl font-black tracking-tight">Courses</h1>
        <p className="mt-1 text-lg text-ink-soft">Each course targets the English sounds that speakers of one language mix up most.</p>

        <ul className="mt-6 flex flex-col gap-3">
          {COURSES.map((c) => (
            <li key={c.id}>
              {c.available ? (
                <Link href="/" className="flex items-center gap-4 rounded-3xl border-2 border-brand bg-surface p-4 shadow-[0_4px_0_var(--brand-edge)]">
                  <span className="grid h-16 w-20 shrink-0 place-items-center rounded-2xl bg-brand px-1 text-center text-sm leading-tight font-black text-white">{c.native}</span>
                  <span className="flex-1">
                    <span className="block text-lg font-black">English for {c.from} speakers</span>
                    <span className="block text-sm font-semibold text-ink-soft">
                      {UNITS.length} sounds, {lessonCount} lessons
                    </span>
                  </span>
                  <span className="rounded-xl bg-brand px-3 py-1.5 text-sm font-black text-white">Continue</span>
                </Link>
              ) : (
                <div className="flex items-center gap-4 rounded-3xl border-2 border-line-strong bg-surface/70 p-4" aria-label={`English for ${c.from} speakers, coming soon`}>
                  <span className="grid h-16 w-20 shrink-0 place-items-center rounded-2xl bg-line px-1 text-center text-sm leading-tight font-black text-ink-soft">{c.native}</span>
                  <span className="flex-1">
                    <span className="block text-lg font-black text-ink-soft">English for {c.from} speakers</span>
                    <span className="block text-sm font-semibold text-ink-soft">Coming soon</span>
                  </span>
                  <span className="text-line-strong">
                    <LockIcon />
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
