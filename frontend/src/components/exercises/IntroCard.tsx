import { plain, type Unit } from "@/lib/course";
import { lessonLetters } from "@/lib/soundNames";
import { speak } from "@/lib/speech";
import { getTip } from "@/lib/tips";
import { EarIcon, SlowIcon } from "../Icons";
import { ProgressBar } from "../ProgressBar";
import { WordDisplay } from "../WordDisplay";

export function IntroCard({ unit, index, total, onDone }: { unit: Unit; index: number; total: number; onDone: () => void }) {
  const tips = unit.tipIds.map(getTip).filter((t) => t !== undefined);
  const example = unit.words[0];
  const spoken = plain(example);
  return (
    <section className="flex flex-col">
      <p className="text-center text-ink-soft">New sound</p>
      <h1 className="mt-1 text-center font-display text-4xl font-extrabold tracking-tight">
        Meet the <span className="word-highlight">“{lessonLetters(unit.sounds)}”</span>
      </h1>

      <div className="mt-10 flex justify-center">
        <div className="relative flex items-center">
          <WordDisplay text={example} />
          <div className="absolute top-1/2 left-full ml-1 flex -translate-y-1/2 items-center">
            <button onClick={() => speak(spoken)} aria-label={`Hear "${spoken}"`} className="grid size-12 place-items-center rounded-full text-ink hover:text-ink-soft">
              <EarIcon className="size-10" />
            </button>
            <button onClick={() => speak(spoken, 0.45)} aria-label={`Hear "${spoken}" slowly`} className="grid size-10 place-items-center rounded-full text-ink-soft hover:text-ink">
              <SlowIcon className="size-6" />
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-12 grid w-full max-w-3xl gap-8 sm:grid-cols-2">
        {tips.map((tip) => (
          <div key={tip.title}>
            <h2 className="font-display text-xl font-bold">{tip.title}</h2>
            <p className="mt-2 text-ink-soft">{tip.why}</p>
            <p className="mt-3 border-l-4 border-highlight pl-3.5">{tip.how}</p>
          </div>
        ))}
      </div>

      <div className="mt-[calc(1.5rem+0.25in)] flex min-h-20 items-center">
        <button onClick={onDone} className="ml-auto rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink hover:opacity-90">
          Continue
        </button>
      </div>

      <ProgressBar done={index} total={total} />
    </section>
  );
}
