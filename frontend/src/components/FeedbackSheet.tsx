import type { CSSProperties, ReactNode } from "react";
import { CheckIcon, PlayIcon } from "./Icons";
import { Mascot } from "./Mascot";

export type Tone = "ok" | "close" | "wrong";

const TONE: Record<Tone, { bg: string; ink: string; face: string; edge: string }> = {
  ok: { bg: "var(--ok-bg)", ink: "var(--ok-edge)", face: "var(--ok)", edge: "var(--ok-edge)" },
  close: { bg: "var(--close-bg)", ink: "#8a5a00", face: "var(--close)", edge: "var(--close-edge)" },
  wrong: { bg: "var(--bad-bg)", ink: "var(--bad-edge)", face: "var(--bad)", edge: "var(--bad-edge)" },
};

interface Props {
  tone: Tone;
  title: string;
  line: string;
  children?: ReactNode;
  primaryLabel: string;
  onPrimary: () => void;
  onPlay?: () => void;
  playing?: boolean;
  onSkip?: () => void;
}

export function FeedbackSheet({ tone, title, line, children, primaryLabel, onPrimary, onPlay, playing, onSkip }: Props) {
  const t = TONE[tone];
  return (
    <div className="sheet-up fixed inset-x-0 bottom-0 z-20 border-t-2" style={{ background: t.bg, borderColor: t.face }} role="status" aria-live="polite">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-5 pb-6">
        <div className="flex items-center gap-3">
          {tone === "wrong" ? (
            <Mascot mood="oops" size={52} className="shrink-0" />
          ) : (
            <span className="pop-in grid size-11 shrink-0 place-items-center rounded-full text-white" style={{ background: t.face }}>
              <CheckIcon />
            </span>
          )}
          <div style={{ color: t.ink }}>
            <h2 className="text-2xl font-black">{title}</h2>
            <p className="text-lg font-bold">{line}</p>
          </div>
        </div>
        {children}
        <div className="flex flex-wrap items-center gap-3">
          {onPlay && (
            <button onClick={onPlay} className="btn-ghost flex items-center gap-2 rounded-2xl px-4 py-3 font-extrabold" aria-pressed={playing}>
              <PlayIcon className="size-5" />
              {playing ? "Playing…" : "Hear my try"}
            </button>
          )}
          {onSkip && (
            <button onClick={onSkip} className="px-2 py-3 font-extrabold text-ink-soft underline-offset-4 hover:underline">
              Skip this one
            </button>
          )}
          <button
            onClick={onPrimary}
            autoFocus
            className="btn-3d ml-auto min-w-40 rounded-2xl px-6 py-3 text-lg font-black text-white"
            style={{ "--face": t.face, "--edge": t.edge } as CSSProperties}
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
