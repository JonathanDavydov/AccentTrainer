import { plain, segmentWords } from "@/lib/course";
import type { Mark } from "@/lib/judge";

const BORDER: Record<Mark, string> = {
  idle: "border-line",
  ok: "border-ok",
  close: "border-close",
  wrong: "border-bad",
  missing: "border-bad",
  extra: "border-close",
};

interface Props {
  text: string;
  marks?: Mark[][] | null;
  celebrate?: boolean;
}

/** The text to say. The lesson's letters are pink and underlined; after an attempt their underline takes the sound's colour. */
export function WordDisplay({ text, marks = null, celebrate = false }: Props) {
  const words = segmentWords(text);
  const sentence = words.length > 1;
  let order = 0;
  return (
    <p
      className={`flex flex-wrap justify-center gap-x-[0.3em] gap-y-3 text-center font-display font-extrabold tracking-tight ${
        sentence ? "text-4xl leading-tight sm:text-5xl" : "text-6xl leading-none sm:text-7xl"
      }`}
      aria-label={plain(text)}
    >
      {words.map((segs, wi) => (
        <span key={wi} className="inline-flex gap-[3px]" aria-hidden="true">
          {segs.map((seg, si) => {
            const mark = seg.target ? (marks?.[wi]?.[si] ?? "idle") : "idle";
            const border = seg.target ? (mark === "idle" ? "border-highlight" : BORDER[mark]) : "border-transparent";
            return (
              <span
                key={si}
                className={`rounded-b-sm border-b-[6px] pb-2 transition-colors duration-500 ${border} ${seg.target && !celebrate ? "text-highlight" : ""}`}
              >
                {celebrate
                  ? [...seg.text].map((ch, k) => (
                      <span key={k} className="letter-hop" style={{ animationDelay: `${order++ * 70}ms` }}>
                        {ch}
                      </span>
                    ))
                  : seg.text}
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}
