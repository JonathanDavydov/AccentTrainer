import type { CSSProperties } from "react";
import { plain, segmentWords, type Unit } from "@/lib/course";
import type { Mark } from "@/lib/judge";

const MARK_COLOR: Record<Exclude<Mark, "idle">, { text: string; bar: string }> = {
  ok: { text: "var(--ok)", bar: "var(--ok)" },
  close: { text: "var(--close-edge)", bar: "var(--close)" },
  wrong: { text: "var(--bad)", bar: "var(--bad)" },
  missing: { text: "var(--bad)", bar: "var(--bad)" },
  extra: { text: "var(--bad)", bar: "var(--bad)" },
};

interface Props {
  unit: Unit;
  text: string;
  marks?: Mark[][] | null;
  celebrate?: boolean;
}

export function WordDisplay({ unit, text, marks = null, celebrate = false }: Props) {
  const words = segmentWords(text);
  const sentence = words.length > 1;
  let n = 0;
  return (
    <p
      className={`flex flex-wrap justify-center gap-x-[0.3em] gap-y-2 text-center font-black tracking-tight ${sentence ? "text-4xl leading-tight sm:text-5xl" : "text-6xl leading-none sm:text-7xl"}`}
      aria-label={plain(text)}
    >
      {words.map((segs, wi) => (
        <span key={wi} className="inline-flex" aria-hidden="true">
          {segs.map((seg, si) => {
            const mark = seg.target ? (marks?.[wi]?.[si] ?? "idle") : "idle";
            const style: CSSProperties = {};
            let bar = "transparent";
            if (seg.target) {
              style.color = unit.color;
              bar = unit.color;
            }
            if (mark !== "idle") {
              style.color = MARK_COLOR[mark].text;
              bar = MARK_COLOR[mark].bar;
            }
            const i = n++;
            return (
              <span
                key={si}
                className={`inline-block border-b-[6px] pb-1.5 transition-colors duration-300 ${celebrate ? "letter-pop" : ""}`}
                style={{ ...style, borderColor: bar, animationDelay: celebrate ? `${i * 50}ms` : undefined }}
              >
                {seg.text}
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}
