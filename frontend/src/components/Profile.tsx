"use client";

import Link from "next/link";
import { useState } from "react";
import { UNITS } from "@/lib/course";
import { resetProgress, setName, useProgress } from "@/lib/progress";
import { lessonLetters } from "@/lib/soundNames";

export function Profile() {
  const progress = useProgress();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const unitStats = UNITS.map((unit) => {
    const done = unit.lessons.filter((l) => progress.lessons[l.id]?.completed);
    const accuracy = done.length ? done.reduce((s, l) => s + (progress.lessons[l.id]?.bestAccuracy ?? 0), 0) / done.length : null;
    return { unit, done: done.length, total: unit.lessons.length, accuracy };
  });
  const lessonsDone = unitStats.reduce((n, s) => n + s.done, 0);
  const lessonsTotal = unitStats.reduce((n, s) => n + s.total, 0);
  const mastered = unitStats.filter((s) => s.done === s.total).length;
  const weakest = unitStats.filter((s) => s.accuracy !== null && s.done < s.total).sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1))[0];
  const suggestion = weakest ?? unitStats.find((s) => s.done < s.total);
  const nextLesson = suggestion?.unit.lessons.find((l) => !progress.lessons[l.id]?.completed);
  const name = progress.name || "Learner";

  const stats = [
    { value: progress.xp, label: "total XP" },
    { value: progress.streak, label: "day streak" },
    { value: `${lessonsDone}/${lessonsTotal}`, label: "lessons done" },
    { value: `${mastered}/${UNITS.length}`, label: "sounds mastered" },
  ];

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      <section className="flex items-center gap-5">
        <span aria-hidden="true" className="grid size-20 shrink-0 place-items-center rounded-2xl bg-secondary-200 font-display text-4xl font-extrabold text-white">
          {name[0].toUpperCase()}
        </span>
        <div>
          {editing ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setName(draft);
                setEditing(false);
              }}
            >
              <label htmlFor="name" className="sr-only">
                Your name
              </label>
              <input
                id="name"
                autoFocus
                value={draft}
                maxLength={30}
                onChange={(e) => setDraft(e.target.value)}
                className="w-52 rounded-lg border-[1.5px] border-brand bg-paper px-3 py-1.5 font-display text-2xl font-bold outline-none"
              />
              <button className="rounded-xl bg-brand px-4 py-2 font-bold text-brand-ink hover:opacity-90">Save</button>
            </form>
          ) : (
            <button
              onClick={() => {
                setDraft(progress.name);
                setEditing(true);
              }}
              title="Change your name"
              className="font-display text-3xl font-bold tracking-tight hover:text-ink-soft"
            >
              {name}
            </button>
          )}
          <p className="text-ink-soft">Learning English, from Spanish</p>
        </div>
      </section>

      <div className="flex flex-wrap gap-10">
        {stats.map((s) => (
          <div key={s.label}>
            <b className="block font-display text-5xl leading-none font-extrabold">{s.value}</b>
            <span className="text-sm text-ink-soft">{s.label}</span>
          </div>
        ))}
      </div>

      {suggestion && nextLesson && (
        <Link href={`/practice/${nextLesson.id}`} className="flex items-center gap-4 rounded-2xl border border-line p-4 hover:border-brand">
          <span className="grid min-w-16 place-items-center font-display text-2xl font-extrabold text-highlight">{lessonLetters(suggestion.unit.sounds)}</span>
          <span className="flex-1">
            <span className="block text-sm text-ink-soft">{weakest ? "Your trickiest sound so far" : "Up next"}</span>
            <span className="block font-display text-lg font-bold">
              {suggestion.unit.title}: {nextLesson.title}
            </span>
          </span>
          <span className="rounded-xl bg-brand px-4 py-2 font-bold text-brand-ink">Practice</span>
        </Link>
      )}

      <section>
        <h2 className="mb-4 font-display text-xl font-bold">Your sounds</h2>
        <ul className="flex flex-col gap-4">
          {unitStats.map(({ unit, done, total, accuracy }) => (
            <li key={unit.id} className="flex items-center gap-4">
              <span className="grid min-w-12 place-items-center font-display text-xl font-extrabold text-highlight">{lessonLetters(unit.sounds)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-bold">{unit.title}</span>
                  <span className="shrink-0 text-sm text-ink-soft">{accuracy === null ? "Not started" : `${Math.round(accuracy * 100)}% first try`}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={`${done} of ${total} lessons done`}>
                  <div className="h-full rounded-full bg-ok" style={{ width: `${(done / total) * 100}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-wrap items-center gap-3 border-t border-line pt-6 text-sm">
        {confirmReset ? (
          <>
            <span className="font-bold">Erase all XP, streaks and lessons?</span>
            <button
              onClick={() => {
                resetProgress();
                setConfirmReset(false);
              }}
              className="rounded-xl bg-bad px-4 py-2 font-bold text-paper hover:opacity-90"
            >
              Erase progress
            </button>
            <button onClick={() => setConfirmReset(false)} className="rounded-xl border-[1.5px] border-line px-4 py-2 font-bold hover:border-brand">
              Keep it
            </button>
          </>
        ) : (
          <button onClick={() => setConfirmReset(true)} className="font-bold text-ink-soft hover:text-bad">
            Reset progress
          </button>
        )}
        <span className="text-ink-soft">Progress is saved in this browser.</span>
      </section>
    </div>
  );
}
