"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import type { PhonemeResult } from "@/lib/api";
import { analyzeAttempt } from "@/lib/analyzeAttempt";
import { plain, segmentWords, type Unit } from "@/lib/course";
import { judge, type Judgement } from "@/lib/judge";
import { playSfx } from "@/lib/sfx";
import { lessonLetters, soundLetters, soundName } from "@/lib/soundNames";
import { speak } from "@/lib/speech";
import { getTip } from "@/lib/tips";
import { useRecorder } from "@/lib/useRecorder";
import { FeedbackSheet } from "../FeedbackSheet";
import { MicIcon, SlowIcon, SpeakerIcon, StopIcon } from "../Icons";
import { Waveform } from "../Waveform";
import { WordDisplay } from "../WordDisplay";

const XP_FIRST_TRY = 10;
const XP_LATER = 5;

function missLine(p: PhonemeResult | null, unit: Unit): string {
  const target = p?.expected ? soundLetters(p.expected) : lessonLetters(unit.sounds);
  if (!p) return `Your “${target}” didn’t come through.`;
  if (p.status === "extra") return `We heard an extra “${soundLetters(p.heard ?? "")}” before the “s”.`;
  if (p.status === "missing") return `We didn’t hear the “${target}”.`;
  return `We heard “${soundName(p.heard ?? "")}” instead of “${target}”.`;
}

interface Props {
  unit: Unit;
  text: string;
  onDone: (xp: number, firstTry: boolean) => void;
}

export function SayExercise({ unit, text, onDone }: Props) {
  const [tries, setTries] = useState(0);
  const [phase, setPhase] = useState<"ready" | "analyzing" | "feedback">("ready");
  const [judgement, setJudgement] = useState<Judgement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const spoken = plain(text);
  const sentence = segmentWords(text).length > 1;
  const letters = lessonLetters(unit.sounds);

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
        setPhase("feedback");
        playSfx(j.passed ? "pass" : "miss");
      } catch {
        setError("Couldn’t check your recording. Make sure the backend is running, then try again.");
        setPhase("ready");
      }
    },
    [tries, text, unit],
  );

  const recorder = useRecorder(submit);
  const recording = recorder.state === "recording";

  function toggleMic() {
    if (recording) recorder.stop();
    else if (phase === "ready") void recorder.start();
  }

  function primary() {
    if (!judgement) return;
    recorder.stopPlayback();
    if (judgement.passed) {
      onDone(tries === 1 ? XP_FIRST_TRY : XP_LATER, tries === 1);
    } else {
      setJudgement(null);
      setPhase("ready");
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input")) return;
      if (e.code === "Space" && (phase === "ready" || recording)) {
        e.preventDefault();
        toggleMic();
      } else if (e.key === "Enter" && phase === "feedback") {
        primary();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const passed = phase === "feedback" && !!judgement?.passed;
  const status = recording ? "Listening… tap to stop" : phase === "analyzing" ? "Checking your sounds…" : phase === "ready" ? "Tap the mic and say it" : "";

  let sheet = null;
  if (phase === "feedback" && judgement) {
    const { verdict, focus } = judgement;
    const target = focus?.expected ? soundLetters(focus.expected) : letters;
    const tip = verdict === "wrong" || verdict === "close" ? getTip(focus?.tip_id ?? null) : undefined;
    const tone = verdict === "ok" ? "ok" : verdict === "close" ? "close" : "wrong";
    const title = { ok: "Nice!", close: "Almost!", wrong: "Not quite", unclear: "We couldn’t catch that" }[verdict];
    const line = {
      ok: `That “${target}” came through clearly.`,
      close: `Your “${target}” is close. Good enough to move on.`,
      wrong: missLine(focus, unit),
      unclear: `Say the whole ${sentence ? "sentence" : "word"}, a little louder and closer to the mic.`,
    }[verdict];
    sheet = (
      <FeedbackSheet
        tone={tone}
        title={title}
        line={line}
        primaryLabel={judgement.passed ? "Continue" : "Try again"}
        onPrimary={primary}
        onPlay={recorder.audioUrl ? (recorder.playing ? recorder.stopPlayback : recorder.play) : undefined}
        playing={recorder.playing}
        onSkip={!judgement.passed && tries >= 3 ? () => onDone(0, false) : undefined}
      >
        {tip && (
          <div className="rounded-2xl bg-surface/70 p-4">
            <p className="leading-snug">{tip.how}</p>
            {verdict === "wrong" && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-ink-soft">Hear the difference:</span>
                {tip.pairs.map(([no, yes]) => (
                  <span key={yes} className="flex overflow-hidden rounded-xl border-2 border-line-strong bg-surface text-sm font-extrabold">
                    <button onClick={() => speak(no)} className="px-3 py-1.5 text-ink-soft line-through decoration-2">
                      {no}
                    </button>
                    <button onClick={() => speak(yes)} className="border-l-2 border-line-strong px-3 py-1.5 text-ok-edge">
                      {yes}
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </FeedbackSheet>
    );
  }

  return (
    <div className={`flex w-full flex-col items-center gap-7 ${phase === "feedback" ? "pb-64" : ""}`}>
      <h1 className="text-xl font-extrabold text-ink-soft">
        Say this {sentence ? "sentence" : "word"}, watching the <span style={{ color: unit.color }}>“{letters}”</span>
      </h1>

      <WordDisplay unit={unit} text={text} marks={phase === "feedback" ? (judgement?.marks ?? null) : null} celebrate={passed} />

      <div className="flex gap-3">
        <button onClick={() => speak(spoken)} className="btn-ghost grid size-14 place-items-center rounded-2xl text-brand" aria-label={`Hear “${spoken}”`} title="Hear it">
          <SpeakerIcon />
        </button>
        <button onClick={() => speak(spoken, 0.45)} className="btn-ghost grid size-14 place-items-center rounded-2xl text-brand" aria-label={`Hear “${spoken}” slowly`} title="Hear it slowly">
          <SlowIcon />
        </button>
      </div>

      <div className="w-full max-w-sm">
        <Waveform levels={recorder.levels} recording={recording} playProgress={recorder.playProgress} color={unit.color} />
      </div>

      <div className="flex flex-col items-center gap-3">
        <button
          onClick={toggleMic}
          disabled={phase !== "ready" && !recording}
          aria-label={recording ? "Stop recording" : "Start recording"}
          className={`btn-3d relative isolate grid size-24 place-items-center rounded-full text-white ${recording ? "mic-ring" : ""}`}
          style={
            (recording
              ? { "--face": "var(--bad)", "--edge": "var(--bad-edge)" }
              : phase === "ready"
                ? { "--face": unit.color, "--edge": unit.edge }
                : {}) as CSSProperties
          }
        >
          {recording ? <StopIcon /> : <MicIcon />}
        </button>
        <p className="min-h-6 font-bold text-ink-soft" aria-live="polite">
          {status}
        </p>
        {(error || recorder.error) && <p className="max-w-sm text-center font-bold text-bad">{error ?? recorder.error}</p>}
      </div>

      {sheet}
    </div>
  );
}
