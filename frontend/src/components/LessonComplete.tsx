import Link from "next/link";
import type { CSSProperties } from "react";
import type { Lesson, Unit } from "@/lib/course";
import { BoltIcon, CheckIcon, FlameIcon } from "./Icons";
import { Mascot } from "./Mascot";
import { Sky } from "./Sky";

interface Props {
  unit: Unit;
  lesson: Lesson;
  xp: number;
  firstTry: number;
  scored: number;
  streak: number;
  nextLessonId: string | null;
  onRestart: () => void;
}

export function LessonComplete({ unit, lesson, xp, firstTry, scored, streak, nextLessonId, onRestart }: Props) {
  const stats = [
    { label: "XP earned", value: `+${xp}`, icon: <BoltIcon className="size-7" />, color: "#e0a800" },
    { label: "First try", value: `${firstTry}/${scored}`, icon: <CheckIcon className="size-7" />, color: "var(--ok)" },
    { label: "Day streak", value: String(streak), icon: <FlameIcon className="size-7" />, color: "#ff8a1f" },
  ];

  return (
    <>
      <Sky />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-7 px-4 py-10 text-center">
        <div className="pop-in relative">
          <Mascot mood="cheer" size={130} className="mascot-bob" />
          <span
            className="absolute -right-3 bottom-2 rounded-xl px-2.5 py-1 text-lg font-black text-white shadow-[0_3px_0_var(--edge)]"
            style={{ background: unit.color, "--edge": unit.edge } as CSSProperties}
          >
            {lesson.title}
          </span>
        </div>
        <div>
          <h1 className="text-4xl font-black tracking-tight">Lesson complete!</h1>
          <p className="mt-2 text-lg text-ink-soft">{unit.title}. See you tomorrow to keep your streak alive.</p>
        </div>

        <dl className="grid w-full grid-cols-3 gap-3">
          {stats.map((s, i) => (
            <div key={s.label} className="pop-in overflow-hidden rounded-2xl border-2" style={{ borderColor: s.color, animationDelay: `${150 + i * 120}ms` }}>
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
            {nextLessonId ? "Next lesson" : "Back to the map"}
          </Link>
          <Link href="/" className="btn-ghost rounded-2xl py-4 text-lg font-black">
            Back to the map
          </Link>
          <button onClick={onRestart} className="py-2 font-extrabold text-ink-soft hover:underline">
            Practice this lesson again
          </button>
        </div>
      </main>
    </>
  );
}
