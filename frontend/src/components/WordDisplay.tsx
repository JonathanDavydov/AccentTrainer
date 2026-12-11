import type { CSSProperties } from "react";
import type { Mark } from "@/lib/judge";
import { isTargetPosition, type Lesson, type LessonItem } from "@/lib/lessons";

const MARK_STYLE: Record<Exclude<Mark, "idle">, { color: string; bar: string }> = {
  ok: { color: "var(--ok)", bar: "var(--ok)" },
  close: { color: "var(--close-edge)", bar: "var(--close)" },
  wrong: { color: "var(--bad)", bar: "var(--bad)" },
  missing: { color: "var(--bad)", bar: "var(--bad)" },
  extra: { color: "var(--bad)", bar: "var(--bad)" },
};

interface Props {
  lesson: Lesson;
  item: LessonItem;
  marks: Mark[][] | null;
  celebrate: boolean;
}

export function WordDisplay({ lesson, item, marks, celebrate }: Props) {
  let n = 0;
  return (
    <p className="text-center text-6xl leading-none font-black tracking-tight break-words sm:text-7xl" aria-label={item.text}>
      {item.letters.map((chunks, wi) => (
        <span key={wi} className="inline-flex gap-[2px] not-first:ml-[0.3em]" aria-hidden="true">
          {chunks.map((chunk, ci) => {
            const target = isTargetPosition(lesson, item.phonemes[wi], ci);
            const mark = marks?.[wi]?.[ci] ?? "idle";
            const style: CSSProperties = {};
            let bar = "transparent";
            if (target) {
              bar = lesson.color;
              style.color = lesson.color;
            }
            if (mark !== "idle") {
              style.color = MARK_STYLE[mark].color;
              bar = MARK_STYLE[mark].bar;
            }
            const i = n++;
            return (
              <span
                key={ci}
                className={`inline-block rounded-b-sm border-b-[7px] pb-2 transition-colors duration-300 ${celebrate ? "letter-pop" : ""}`}
                style={{ ...style, borderColor: bar, animationDelay: celebrate ? `${i * 60}ms` : undefined }}
              >
                {chunk}
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}
