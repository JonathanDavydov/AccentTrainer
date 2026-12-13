import type { PhonemeResult } from "@/lib/api";
import type { Unit } from "@/lib/course";
import type { Judgement } from "@/lib/judge";
import { lessonLetters, soundName } from "@/lib/soundNames";
import { speak } from "@/lib/speech";
import { getTip } from "@/lib/tips";
import { ChevronsIcon } from "./Icons";

function describe(p: PhonemeResult | null, unit: Unit, verdict: Judgement["verdict"], sentence: boolean): string {
  if (verdict === "unclear") return `We couldn't catch that. Say the whole ${sentence ? "sentence" : "word"}, a little closer to the mic.`;
  const target = p?.expected ? soundName(p.expected) : lessonLetters(unit.sounds);
  if (!p) return `Your "${target}" didn't come through.`;
  if (p.status === "missing") return `We didn't hear "${target}".`;
  if (p.status === "extra") return `We heard an extra "${soundName(p.heard ?? "")}" before the "s".`;
  if (verdict === "close") return `Almost: your "${target}" is close. Good enough to move on.`;
  return `We heard "${soundName(p.heard ?? "")}" instead of "${target}".`;
}

/** The one-line verdict under the progress bar, with the tip and drills folded away. A pass shows nothing: the letters hop. */
export function Feedback({ judgement, unit, sentence }: { judgement: Judgement; unit: Unit; sentence: boolean }) {
  if (judgement.verdict === "ok") return null;
  const { focus, verdict } = judgement;
  const tip = verdict === "unclear" ? undefined : getTip(focus?.tip_id ?? null);
  const line = describe(focus, unit, verdict, sentence);

  return (
    <div className="flex flex-col gap-6 pt-10" aria-live="polite">
      <details className="group">
        <summary className={`flex list-none items-center gap-3 [&::-webkit-details-marker]:hidden ${tip ? "cursor-pointer" : "pointer-events-none"}`}>
          <h3 className="font-display text-xl font-bold">{line}</h3>
          {tip && (
            <span
              className="grid size-9 shrink-0 place-items-center rounded-lg border-[1.5px] border-line text-ink-soft group-open:border-brand group-open:text-brand hover:border-brand hover:text-brand"
              aria-hidden="true"
            >
              <ChevronsIcon className="size-5 transition-transform group-open:rotate-180" />
            </span>
          )}
          {tip && <span className="sr-only">Show how to fix it</span>}
        </summary>
        {tip && (
          <div className="pt-1">
            {verdict !== "close" && <p className="mt-2 max-w-[62ch] text-ink-soft">{tip.why}</p>}
            <p className="mt-3 max-w-[62ch] border-l-4 border-highlight pl-3.5">{tip.how}</p>
            <p className="mt-4 mb-2 font-bold">Warm up with pairs. Tap each word to hear the difference, then say both.</p>
            <div className="flex flex-wrap gap-2">
              {tip.pairs.map(([no, yes]) => (
                <span key={yes} className="flex overflow-hidden rounded-lg border-[1.5px] border-line">
                  <button onClick={() => speak(no)} className="bg-surface px-3 py-1.5 font-bold text-bad line-through decoration-2">
                    {no}
                  </button>
                  <button onClick={() => speak(yes)} className="border-l-[1.5px] border-line bg-surface px-3 py-1.5 font-bold text-ok">
                    {yes}
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </details>
    </div>
  );
}
