import type { CSSProperties } from "react";
import type { Unit } from "@/lib/course";
import { lessonLetters } from "@/lib/soundNames";
import { speak } from "@/lib/speech";
import { getTip } from "@/lib/tips";
import { SlowIcon, SpeakerIcon } from "../Icons";
import { Mascot } from "../Mascot";
import { WordDisplay } from "../WordDisplay";

export function IntroCard({ unit, onDone }: { unit: Unit; onDone: () => void }) {
  const tips = unit.tipIds.map(getTip).filter((t) => t !== undefined);
  const example = unit.words[0];
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex items-end gap-3 self-start">
        <Mascot mood="cheer" size={72} className="mascot-bob shrink-0" />
        <div className="mb-4 rounded-2xl border-2 border-line-strong bg-surface px-4 py-2 font-bold shadow-[0_3px_0_var(--line-strong)]">
          New sound! Let’s meet the “{lessonLetters(unit.sounds)}”.
        </div>
      </div>

      <WordDisplay unit={unit} text={example} />
      <div className="flex gap-3">
        <button onClick={() => speak(example.replace(/[[\]]/g, ""))} className="btn-ghost grid size-14 place-items-center rounded-2xl text-brand" aria-label="Hear the example">
          <SpeakerIcon />
        </button>
        <button onClick={() => speak(example.replace(/[[\]]/g, ""), 0.45)} className="btn-ghost grid size-14 place-items-center rounded-2xl text-brand" aria-label="Hear the example slowly">
          <SlowIcon />
        </button>
      </div>

      <div className="flex w-full flex-col gap-3">
        {tips.map((tip) => (
          <section key={tip.title} className="rounded-2xl border-2 bg-surface p-4" style={{ borderColor: unit.color }}>
            <h2 className="text-lg font-black" style={{ color: unit.edge }}>
              {tip.title}
            </h2>
            <p className="mt-1 leading-snug">{tip.how}</p>
            <p className="mt-2 text-sm leading-snug text-ink-soft">{tip.why}</p>
          </section>
        ))}
      </div>

      <button
        onClick={onDone}
        className="btn-3d w-full rounded-2xl py-4 text-lg font-black text-white"
        style={{ "--face": unit.color, "--edge": unit.edge } as CSSProperties}
      >
        Got it, let’s practice
      </button>
    </div>
  );
}
