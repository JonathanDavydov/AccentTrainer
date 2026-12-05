import type { AnalyzeResponse, PhonemeResult } from "@/lib/api";
import { getTip } from "@/lib/tips";
import { speak } from "@/lib/speech";
import { soundName } from "@/lib/soundNames";

function describe(p: PhonemeResult): string {
  if (p.status === "close") return `Almost: your "${soundName(p.expected!)}" is getting close.`;
  if (p.status === "missing") return `We didn't hear the "${soundName(p.expected!)}" sound.`;
  if (p.status === "extra") return `We heard an extra "${soundName(p.heard!)}" sound.`;
  return `Your "${soundName(p.expected!)}" sounded like "${soundName(p.heard!)}".`;
}

interface Props {
  result: AnalyzeResponse;
  passed: boolean;
}

/** The explanation under the progress bar. Try again / Next word live above the bar, in LessonPlayer. */
export function Feedback({ result, passed }: Props) {
  // Real mistakes (red) come before polish hints (yellow: close sounds and extra sounds).
  const isRed = (s: string) => s === "wrong" || s === "missing";
  const firstError = result.phonemes.find((p) => isRed(p.status)) ?? result.phonemes.find((p) => p.status !== "ok");
  const tip = getTip(firstError?.tip_id ?? null);

  return (
    <div className="flex flex-col gap-6 pt-10" aria-live="polite">
      {/* No score shown on purpose: the coloured underline is the feedback. */}
      {passed && <p className="text-lg font-bold">Nice! That one landed.</p>}

      {firstError && (
        <details className="group">
          {/* Collapsed by default: just the one-line verdict. Open it for the why, the how and the drills. */}
          <summary
            className={`flex list-none items-center gap-3 [&::-webkit-details-marker]:hidden ${tip ? "cursor-pointer" : "pointer-events-none"}`}
          >
            <h3 className="font-display text-xl font-bold">{describe(firstError)}</h3>
            {tip && (
              <span
                className="grid size-9 shrink-0 place-items-center rounded-lg border-[1.5px] border-line text-ink-soft group-open:border-brand group-open:text-brand hover:border-brand hover:text-brand"
                aria-hidden="true"
              >
                <DoubleChevronIcon />
              </span>
            )}
            {tip && <span className="sr-only">Show how to fix it</span>}
          </summary>
          {tip && (
            <div className="pt-1">
              {firstError.status !== "close" && <p className="mt-2 max-w-[62ch] text-ink-soft">{tip.why}</p>}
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
      )}
    </div>
  );
}

/** Two stacked down arrows (a double "v"). Flips to point up while the explanation is open. */
function DoubleChevronIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-5 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 5l5 4 5-4M5 11l5 4 5-4" />
    </svg>
  );
}
