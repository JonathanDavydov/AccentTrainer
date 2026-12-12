"use client";

import { useEffect, useState } from "react";
import { playSfx } from "@/lib/sfx";
import { speak } from "@/lib/speech";
import { EarIcon, SlowIcon } from "../Icons";
import { ProgressBar } from "../ProgressBar";

interface Props {
  options: [string, string];
  answer: 0 | 1;
  index: number;
  total: number;
  onDone: (xp: number, firstTry: boolean) => void;
}

export function ListenExercise({ options, answer, index, total, onDone }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const word = options[answer];
  const correct = picked === answer;

  useEffect(() => {
    const t = setTimeout(() => speak(word), 350);
    return () => clearTimeout(t);
  }, [word]);

  function pick(i: number) {
    if (picked !== null) return;
    setPicked(i);
    playSfx(i === answer ? "pass" : "miss");
  }

  return (
    <section className="flex flex-col">
      <h1 className="text-center font-display text-3xl font-bold tracking-tight">Which word do you hear?</h1>
      <div className="mt-8 flex items-center justify-center gap-2">
        <button onClick={() => speak(word)} aria-label="Play the word again" className="grid size-20 place-items-center rounded-full bg-brand text-brand-ink hover:opacity-90">
          <EarIcon className="size-10" />
        </button>
        <button onClick={() => speak(word, 0.45)} aria-label="Play it slowly" title="Play it slowly" className="grid size-12 place-items-center rounded-full text-ink-soft hover:text-ink">
          <SlowIcon />
        </button>
      </div>

      <div className="mx-auto mt-10 grid w-full max-w-xl grid-cols-2 gap-4">
        {options.map((opt, i) => {
          const state = picked === null ? "" : i === answer ? "border-ok text-ok" : i === picked ? "border-bad text-bad" : "opacity-50";
          return (
            <button
              key={opt}
              onClick={() => pick(i)}
              disabled={picked !== null}
              className={`rounded-2xl border-[1.5px] border-line py-8 font-display text-4xl font-extrabold tracking-tight transition-colors enabled:hover:border-brand disabled:cursor-default ${state}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <div className="mt-[calc(1.5rem+0.25in)] flex min-h-20 flex-wrap items-center gap-5">
        <p className="font-display text-xl font-bold" aria-live="polite">
          {picked === null ? "" : correct ? `Right, that was "${word}".` : `That was "${word}", not "${options[picked]}".`}
        </p>
        {picked !== null && !correct && (
          <span className="flex gap-2">
            {options.map((o) => (
              <button key={o} onClick={() => speak(o)} className="rounded-lg border-[1.5px] border-line px-3 py-1.5 font-bold hover:border-brand">
                {o}
              </button>
            ))}
          </span>
        )}
        <button
          onClick={() => onDone(correct ? 5 : 0, correct)}
          disabled={picked === null}
          className="ml-auto rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue
        </button>
      </div>

      <ProgressBar done={index + (picked !== null ? 1 : 0)} total={total} />
    </section>
  );
}
