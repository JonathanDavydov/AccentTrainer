import Link from "next/link";
import type { CSSProperties } from "react";
import type { Lesson } from "@/lib/lessons";
import { lessonLetters } from "@/lib/soundNames";
import { BoltIcon, CheckIcon, FlameIcon } from "./Icons";

interface Props {
  lesson: Lesson;
  xp: number;
  firstTry: number;
  total: number;
  streak: number;
  nextLessonId: string | null;
  onRestart: () => void;
}

export function LessonComplete({ lesson, xp, firstTry, total, streak, nextLessonId, onRestart }: Props) {
  const stats = [
    { label: "XP earned", value: `+${xp}`, icon: <BoltIcon className="size-7" />, color: "#f5b700" },
    { label: "Right first try", value: `${firstTry}/${total}`, icon: <CheckIcon className="size-7" />, color: "var(--ok)" },
    { label: "Day streak", value: String(streak), icon: <FlameIcon className="size-7" />, color: "#ff8a1f" },
  ];

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-8 px-4 py-10 text-center">
      <span
        className="grid size-28 place-items-center rounded-full text-4xl font-black text-white shadow-[0_8px_0_var(--edge)]"
        style={{ background: lesson.color, "--edge": lesson.edge } as CSSProperties}
      >
        {lessonLetters(lesson.sounds)}
      </span>
      <div>
        <h1 className="text-4xl font-black tracking-tight">Lesson complete!</h1>
        <p className="mt-2 text-lg text-ink-soft">{lesson.title}: done. Come back tomorrow to keep your streak.</p>
      </div>

      <dl className="grid w-full grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="overflow-hidden rounded-2xl border-2" style={{ borderColor: s.color }}>
            <dt className="py-1 text-sm font-extrabold text-white" style={{ background: s.color }}>
              {s.label}
            </dt>
            <dd className="flex items-center justify-center gap-1.5 bg-surface py-4 text-2xl font-black">
              {s.icon}
              {s.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex w-full flex-col gap-3">
        <Link href={nextLessonId ? `/practice/${nextLessonId}` : "/"} className="btn-3d rounded-2xl py-4 text-lg font-black text-white">
          {nextLessonId ? "Next lesson" : "Back to lessons"}
        </Link>
        <button onClick={onRestart} className="btn-ghost rounded-2xl py-4 text-lg font-black">
          Practice again
        </button>
      </div>
    </main>
  );
}
