"use client";

import { useEffect, useState } from "react";
import type { Unit } from "@/lib/course";
import { playSfx } from "@/lib/sfx";
import { speak } from "@/lib/speech";
import { FeedbackSheet } from "../FeedbackSheet";
import { SlowIcon, SpeakerIcon } from "../Icons";

interface Props {
  unit: Unit;
  options: [string, string];
  answer: 0 | 1;
  onDone: (xp: number, firstTry: boolean) => void;
}

export function ListenExercise({ unit, options, answer, onDone }: Props) {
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
    <div className="flex w-full flex-col items-center gap-8">
      <h1 className="text-2xl font-black">Which word do you hear?</h1>
      <div className="flex gap-3">
        <button
          onClick={() => speak(word)}
          className="btn-3d grid size-24 place-items-center rounded-3xl text-white"
          style={{ "--face": unit.color, "--edge": unit.edge } as React.CSSProperties}
          aria-label="Play the word again"
        >
          <SpeakerIcon className="size-11" />
        </button>
        <button onClick={() => speak(word, 0.45)} className="btn-ghost grid size-16 place-items-center self-end rounded-2xl text-brand" aria-label="Play it slowly">
          <SlowIcon />
        </button>
      </div>

      <div className="grid w-full grid-cols-2 gap-4">
        {options.map((opt, i) => {
          const state = picked === null ? "idle" : i === answer ? "right" : i === picked ? "wrong" : "idle";
          return (
            <button
              key={opt}
              onClick={() => pick(i)}
              disabled={picked !== null}
              className="btn-ghost rounded-3xl py-8 text-3xl font-black disabled:cursor-default"
              style={
                state === "right"
                  ? { borderColor: "var(--ok)", background: "var(--ok-bg)", color: "var(--ok-edge)" }
                  : state === "wrong"
                    ? { borderColor: "var(--bad)", background: "var(--bad-bg)", color: "var(--bad-edge)" }
                    : undefined
              }
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <FeedbackSheet
          tone={correct ? "ok" : "wrong"}
          title={correct ? "Nice ear!" : "Not quite"}
          line={correct ? `That was “${word}”.` : `That was “${word}”, not “${options[picked]}”.`}
          primaryLabel="Continue"
          onPrimary={() => onDone(correct ? 5 : 0, correct)}
        >
          {!correct && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface/70 p-3">
              <span className="text-sm font-bold text-ink-soft">Compare them:</span>
              {options.map((o) => (
                <button key={o} onClick={() => speak(o)} className="btn-ghost rounded-xl px-3 py-1.5 font-extrabold">
                  {o}
                </button>
              ))}
            </div>
          )}
        </FeedbackSheet>
      )}
    </div>
  );
}
