"use client";

import { useCallback, useEffect, useState } from "react";
import { analyzeAttempt } from "@/lib/analyzeAttempt";
import type { AnalyzeResponse } from "@/lib/api";
import { plain, segmentWords, type Unit } from "@/lib/course";
import { judge, type Judgement } from "@/lib/judge";
import { playSfx } from "@/lib/sfx";
import { speak } from "@/lib/speech";
import { useRecorder } from "@/lib/useRecorder";
import { Feedback } from "../Feedback";
import { EarIcon, SlowIcon } from "../Icons";
import { ProgressBar } from "../ProgressBar";
import { Waveform } from "../Waveform";
import { WordDisplay } from "../WordDisplay";

const XP_FIRST_TRY = 10;
const XP_LATER = 5;

interface Props {
  unit: Unit;
  text: string;
  index: number;
  total: number;
  onDone: (xp: number, firstTry: boolean) => void;
}

export function SayExercise({ unit, text, index, total, onDone }: Props) {
  const [tries, setTries] = useState(0);
  const [passedOn, setPassedOn] = useState<number | null>(null);
  const [phase, setPhase] = useState<"ready" | "analyzing" | "feedback">("ready");
  const [judgement, setJudgement] = useState<Judgement | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const spoken = plain(text);
  const sentence = segmentWords(text).length > 1;

  const submit = useCallback(
    async (audio: Blob) => {
      const attempt = tries + 1;
      setTries(attempt);
      setPhase("analyzing");
      setError(null);
      try {
        const result = await analyzeAttempt({ audio, text, unit, attempt, l1: "spanish" });
        const j = judge(result, unit, text);
        setJudgement(j);
        setResult(result);
        setPhase("feedback");
        if (j.passed) setPassedOn((p) => p ?? attempt);
        playSfx(j.passed ? "pass" : "miss");
      } catch {
        setError("We couldn't check that recording. Is the backend running? Try again in a moment.");
        setPhase("ready");
      }
    },
    [tries, text, unit],
  );

  const recorder = useRecorder(submit, sentence ? 5000 : 2600);
  const recording = recorder.state === "recording";
  const celebrate = phase === "feedback" && !!judgement?.passed;
  const passed = passedOn !== null;

  function toggleMic() {
    if (recording) return recorder.stop();
    if (phase === "analyzing") return;
    setJudgement(null);
    setPhase("ready");
    void recorder.start();
  }

  function next() {
    recorder.stopPlayback();
    onDone(passedOn === 1 ? XP_FIRST_TRY : passed ? XP_LATER : 0, passedOn === 1);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input, summary")) return;
      if (e.code === "Space") {
        e.preventDefault();
        toggleMic();
      } else if (e.key === "Enter" && passed && !recording && phase !== "analyzing") {
        next();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section className="flex flex-col">
      <p className="mb-8 text-center text-ink-soft">Say this {sentence ? "sentence" : "word"}</p>
      <div className="flex justify-center">
        <div className="relative flex items-center">
          <WordDisplay
            key={`${index}-${tries}`}
            text={text}
            marks={phase === "feedback" ? (judgement?.marks ?? null) : null}
            result={phase === "feedback" ? result : null}
            celebrate={celebrate}
          />
          <div className="absolute top-1/2 left-full ml-1 flex -translate-y-1/2 items-center">
            <button
              onClick={() => speak(spoken)}
              aria-label={`Hear how "${spoken}" should sound`}
              title="Hear it"
              className={`grid size-12 place-items-center rounded-full transition-colors duration-300 ${celebrate ? "text-ok" : "text-ink hover:text-ink-soft"}`}
            >
              <EarIcon className="size-10" />
            </button>
            <button onClick={() => speak(spoken, 0.45)} aria-label={`Hear "${spoken}" slowly`} title="Hear it slowly" className="grid size-10 place-items-center rounded-full text-ink-soft hover:text-ink">
              <SlowIcon className="size-6" />
            </button>
          </div>
        </div>
      </div>

      <div className="relative mx-[1in] mt-[calc(2.5rem+0.25in)]">
        <Waveform levels={recorder.levels} active={recording || recorder.playing} lit={recorder.lit} />
        <button
          onClick={recorder.playing ? recorder.stopPlayback : recorder.play}
          disabled={!recorder.audioUrl || recording}
          aria-label={recorder.playing ? "Stop playing your attempt" : "Play your attempt"}
          title={recorder.playing ? "Stop playing" : "Play your attempt"}
          className={`absolute top-1/2 left-full ml-2 grid size-12 -translate-y-1/2 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${
            recorder.playing ? "text-brand" : "text-ink-soft hover:text-ink"
          }`}
        >
          <EarIcon className="size-10" />
        </button>
      </div>

      <div className="mt-[calc(1.5rem+0.25in)] flex min-h-20 flex-wrap items-center gap-5">
        <button
          onClick={toggleMic}
          disabled={phase === "analyzing"}
          aria-label={recording ? "Stop recording" : "Start recording"}
          className={`relative grid size-20 place-items-center rounded-full text-brand-ink disabled:opacity-40 ${recording ? "mic-pulse bg-bad" : "bg-brand"}`}
        >
          <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {recording ? <rect x="7" y="7" width="10" height="10" rx="1.5" /> : <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4" /></>}
          </svg>
        </button>
        <p className="text-ink-soft" aria-live="polite">
          {phase === "analyzing" ? "Listening back to your sounds…" : recording ? "Listening… tap again when you're done." : null}
        </p>
        <span className="ml-auto flex items-center gap-4">
          {!passed && tries >= 3 && !recording && phase !== "analyzing" && (
            <button onClick={next} className="font-bold text-ink-soft hover:text-ink hover:underline">
              Skip
            </button>
          )}
          <button
            onClick={next}
            disabled={!passed || recording || phase === "analyzing"}
            className="rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Continue
          </button>
        </span>
      </div>

      {(error || recorder.error) && <p className="mt-4 font-bold text-bad">{error ?? recorder.error}</p>}

      <ProgressBar done={index + (passed ? 1 : 0)} total={total} />

      {phase === "feedback" && judgement && <Feedback judgement={judgement} unit={unit} sentence={sentence} />}
    </section>
  );
}
