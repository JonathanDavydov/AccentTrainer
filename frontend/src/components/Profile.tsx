"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { UNITS } from "@/lib/course";
import { resetProgress, setName, useProgress } from "@/lib/progress";
import { lessonLetters } from "@/lib/soundNames";
import { BoltIcon, CheckIcon, FlameIcon, TrophyIcon } from "./Icons";
import { Mascot } from "./Mascot";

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
  const started = unitStats.filter((s) => s.accuracy !== null && s.done < s.total);
  const weakest = [...started].sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1))[0];
  const suggestion = weakest ?? unitStats.find((s) => s.done < s.total);
  const nextLesson = suggestion?.unit.lessons.find((l) => !progress.lessons[l.id]?.completed);
  const name = progress.name || "Learner";

  const stats = [
    { label: "Total XP", value: progress.xp, icon: <BoltIcon className="size-7" /> },
    { label: "Day streak", value: progress.streak, icon: <FlameIcon className="size-7" /> },
    { label: "Lessons", value: `${lessonsDone}/${lessonsTotal}`, icon: <CheckIcon className="size-7 text-ok" /> },
    { label: "Sounds mastered", value: `${mastered}/${UNITS.length}`, icon: <TrophyIcon className="size-7 text-[#e0a800]" /> },
  ];

  function save() {
    setName(draft);
    setEditing(false);
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-32 place-items-center rounded-full border-4 border-surface bg-[#e9f3ff] shadow-[0_6px_0_var(--line-strong)]">
          <Mascot mood={lessonsDone ? "cheer" : "happy"} size={112} className="mascot-bob" />
        </span>
        {editing ? (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              save();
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
              className="w-48 rounded-xl border-2 border-brand bg-surface px-3 py-2 text-center text-xl font-black outline-none"
            />
            <button className="btn-3d rounded-xl px-4 py-2 font-black text-white">Save</button>
          </form>
        ) : (
          <button
            onClick={() => {
              setDraft(progress.name);
              setEditing(true);
            }}
            className="rounded-xl px-2 text-3xl font-black tracking-tight hover:bg-line/60"
            title="Change your name"
          >
            {name}
          </button>
        )}
        <p className="font-semibold text-ink-soft">Learning English, from Spanish</p>
      </section>

      <dl className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 rounded-2xl border-2 border-line-strong bg-surface p-4">
            {s.icon}
            <div>
              <dd className="text-2xl leading-none font-black">{s.value}</dd>
              <dt className="mt-1 text-sm font-bold text-ink-soft">{s.label}</dt>
            </div>
          </div>
        ))}
      </dl>

      {suggestion && nextLesson && (
        <Link
          href={`/practice/${nextLesson.id}`}
          className="btn-3d flex items-center gap-4 rounded-3xl p-4 text-left text-white"
          style={{ "--face": suggestion.unit.color, "--edge": suggestion.unit.edge } as CSSProperties}
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-xl font-black" style={{ color: suggestion.unit.color }}>
            {lessonLetters(suggestion.unit.sounds)}
          </span>
          <span>
            <span className="block text-sm font-bold text-white/90">{weakest ? "Your trickiest sound so far" : "Up next"}</span>
            <span className="block text-lg leading-tight font-black">
              {suggestion.unit.title}: {nextLesson.title}
            </span>
          </span>
        </Link>
      )}

      <section>
        <h2 className="mb-3 text-xl font-black">Your sounds</h2>
        <ul className="flex flex-col gap-2">
          {unitStats.map(({ unit, done, total, accuracy }) => (
            <li key={unit.id} className="flex items-center gap-3 rounded-2xl bg-surface/80 p-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl font-black text-white" style={{ background: unit.color }}>
                {lessonLetters(unit.sounds)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-extrabold">{unit.title}</span>
                  <span className="shrink-0 text-sm font-bold text-ink-soft">
                    {accuracy === null ? "Not started" : `${Math.round(accuracy * 100)}% first try`}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line" aria-label={`${done} of ${total} lessons done`} role="img">
                  <div className="h-full rounded-full" style={{ width: `${(done / total) * 100}%`, background: unit.color }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col items-center gap-2 pt-2">
        {confirmReset ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="font-bold">Erase all XP, streaks and lessons?</span>
            <button
              onClick={() => {
                resetProgress();
                setConfirmReset(false);
              }}
              className="btn-3d rounded-xl px-4 py-2 font-black text-white"
              style={{ "--face": "var(--bad)", "--edge": "var(--bad-edge)" } as CSSProperties}
            >
              Erase progress
            </button>
            <button onClick={() => setConfirmReset(false)} className="btn-ghost rounded-xl px-4 py-2 font-black">
              Keep it
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmReset(true)} className="font-bold text-ink-soft hover:text-bad hover:underline">
            Reset progress
          </button>
        )}
        <p className="text-sm text-ink-soft">Progress is saved in this browser.</p>
      </section>
    </div>
  );
}
