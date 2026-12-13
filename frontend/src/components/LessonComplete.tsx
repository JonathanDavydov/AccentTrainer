import Link from "next/link";
import type { Lesson, Unit } from "@/lib/course";
import { lessonLetters } from "@/lib/soundNames";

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
  const letters = lessonLetters(unit.sounds);
  const stats = [
    { value: `+${xp}`, label: "XP earned" },
    { value: `${firstTry}/${scored}`, label: "right first try" },
    { value: String(streak), label: streak === 1 ? "day streak" : "days streak" },
  ];
  return (
    <section>
      <p className="text-sm text-ink-soft">Lesson complete</p>
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {unit.title}: {lesson.title}
      </h1>
      <div className="mt-6 flex flex-wrap gap-10">
        {stats.map((s) => (
          <div key={s.label}>
            <b className="block font-display text-5xl leading-none font-extrabold">{s.value}</b>
            <span className="text-sm text-ink-soft">{s.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 max-w-[60ch]">
        {firstTry === scored
          ? `Everything landed first time. Your "${letters}" sound is in great shape.`
          : `The "${letters}" sound gets easier with every rep. Come back tomorrow to keep your streak going.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {nextLessonId && (
          <Link href={`/practice/${nextLessonId}`} className="rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink hover:opacity-90">
            Next lesson
          </Link>
        )}
        <button onClick={onRestart} className="rounded-xl border-[1.5px] border-line px-5 py-3 font-bold hover:border-brand">
          Practice again
        </button>
        <Link href="/" className="rounded-xl border-[1.5px] border-line px-5 py-3 font-bold hover:border-brand">
          All lessons
        </Link>
      </div>
    </section>
  );
}
