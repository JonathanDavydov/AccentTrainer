"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { UNITS, type LessonKind, type Unit } from "@/lib/course";
import { UPCOMING_UNITS } from "@/lib/courses";
import { useProgress } from "@/lib/progress";
import { lessonLetters } from "@/lib/soundNames";
import { ChatIcon, CheckIcon, HeadphonesIcon, LockIcon, MicIcon, SparkleIcon, TrophyIcon } from "./Icons";
import { Mascot } from "./Mascot";

const WIDTH = 340;
const STEP = 156;
const NODE = 76;
const OFFSETS = [0, 62, 88, 62, 0];

const ICON: Record<LessonKind, ReactNode> = {
  intro: <SparkleIcon />,
  words: <MicIcon className="size-8" />,
  pairs: <HeadphonesIcon />,
  sentences: <ChatIcon />,
  review: <TrophyIcon />,
};

export function CourseMap() {
  const { lessons: done } = useProgress();
  const isDone = (id: string) => done[id]?.completed ?? false;
  const current = UNITS.flatMap((u) => u.lessons).find((l, i, all) => !isDone(l.id) && (i === 0 || isDone(all[i - 1].id) || l.id.endsWith("-1")));

  return (
    <div className="flex flex-col gap-10 pb-48">
      {UNITS.map((unit, ui) => (
        <UnitSection key={unit.id} unit={unit} index={ui} isDone={isDone} currentId={current?.id ?? null} />
      ))}
      {UPCOMING_UNITS.map((u, i) => (
        <section key={u.title} aria-label={`Unit ${UNITS.length + i + 1}: ${u.title}, coming soon`} className="flex items-center gap-4 rounded-3xl border-2 border-dashed border-line-strong bg-surface/70 p-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-line text-line-strong">
            <LockIcon />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl leading-tight font-black text-ink-soft">
              Unit {UNITS.length + i + 1}: {u.title}
            </h2>
            <p className="text-sm leading-snug font-semibold text-ink-soft">{u.summary}</p>
          </div>
          <span className="shrink-0 rounded-xl bg-line px-2.5 py-1 text-sm font-extrabold text-ink-soft">Coming soon</span>
        </section>
      ))}
      <div className="flex flex-col items-center gap-2 text-center">
        <Mascot mood="cheer" size={72} />
        <p className="max-w-64 font-bold text-ink-soft">More sounds are on the way. Keep your streak going!</p>
      </div>
    </div>
  );
}

function UnitSection({ unit, index, isDone, currentId }: { unit: Unit; index: number; isDone: (id: string) => boolean; currentId: string | null }) {
  const flip = index % 2 ? -1 : 1;
  const points = unit.lessons.map((_, i) => ({ x: WIDTH / 2 + OFFSETS[i] * flip, y: NODE / 2 + 8 + i * STEP }));
  const height = points[points.length - 1].y + NODE / 2 + 48;
  const completed = unit.lessons.filter((l) => isDone(l.id)).length;
  const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => `M${a.x} ${a.y} C${a.x} ${a.y + STEP / 2} ${b.x} ${b.y - STEP / 2} ${b.x} ${b.y}`;

  return (
    <section aria-labelledby={`unit-${unit.id}`}>
      <div className="flex items-center gap-4 rounded-3xl p-4 text-white shadow-[0_5px_0_var(--edge)]" style={{ background: unit.color, "--edge": unit.edge } as CSSProperties}>
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-2xl font-black" style={{ color: unit.color }}>
          {lessonLetters(unit.sounds)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`unit-${unit.id}`} className="text-xl leading-tight font-black">
            Unit {index + 1}: {unit.title}
          </h2>
          <p className="text-sm leading-snug font-semibold text-white/90">{unit.summary}</p>
        </div>
        <span className="shrink-0 rounded-xl bg-white/20 px-2.5 py-1 text-sm font-extrabold" title="Lessons done">
          {completed}/{unit.lessons.length}
        </span>
      </div>

      <div className="relative mx-auto mt-16" style={{ width: WIDTH, height }}>
        <svg className="absolute inset-0" width={WIDTH} height={height} aria-hidden="true">
          {points.slice(1).map((p, i) => (
            <path
              key={i}
              d={curve(points[i], p)}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              stroke={isDone(unit.lessons[i].id) ? unit.color : "#cdd5e2"}
              strokeDasharray={isDone(unit.lessons[i].id) ? undefined : "2 18"}
              opacity={isDone(unit.lessons[i].id) ? 0.55 : 1}
            />
          ))}
        </svg>

        {unit.lessons.map((lesson, i) => {
          const p = points[i];
          const complete = isDone(lesson.id);
          const unlocked = i === 0 || isDone(unit.lessons[i - 1].id);
          const isCurrent = lesson.id === currentId;
          const size = lesson.kind === "review" ? NODE + 8 : NODE;
          const mascotLeft = p.x >= WIDTH / 2;
          return (
            <div key={lesson.id} className="absolute flex flex-col items-center" style={{ left: p.x - 70, top: p.y - size / 2, width: 140 }}>
              {isCurrent && (
                <span className="start-bubble absolute -top-11 left-1/2 z-10 rounded-xl border-2 border-line-strong bg-surface px-3 py-1 text-sm font-black whitespace-nowrap" style={{ color: unit.color }}>
                  {complete ? "Practice" : "Start"}
                </span>
              )}
              {unlocked ? (
                <Link
                  href={`/practice/${lesson.id}`}
                  aria-label={`${lesson.title}${complete ? ", done" : ""}`}
                  className={`btn-3d relative isolate grid place-items-center rounded-full text-white ${isCurrent ? "node-halo" : ""}`}
                  style={{ width: size, height: size, "--face": unit.color, "--edge": unit.edge } as CSSProperties}
                >
                  {ICON[lesson.kind]}
                  {complete && (
                    <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-[3px] border-white bg-ok text-white">
                      <CheckIcon className="size-4" />
                    </span>
                  )}
                </Link>
              ) : (
                <span
                  aria-label={`${lesson.title}, locked`}
                  role="img"
                  className="grid place-items-center rounded-full bg-line text-line-strong shadow-[0_4px_0_var(--line-strong)]"
                  style={{ width: size, height: size }}
                >
                  <LockIcon />
                </span>
              )}
              <span className={`mt-2 rounded-lg bg-bg/85 px-2 py-0.5 text-center text-sm leading-tight font-extrabold ${unlocked ? "text-ink" : "text-ink-soft"}`}>
                {lesson.title}
              </span>
              {isCurrent && (
                <div className="mascot-bob absolute top-0" style={mascotLeft ? { right: "calc(50% + 52px)" } : { left: "calc(50% + 52px)" }}>
                  <Mascot size={70} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
