import { WAVE_BARS } from "@/lib/useRecorder";

interface Props {
  levels: number[];
  recording: boolean;
  playProgress: number;
  color: string;
}

export function Waveform({ levels, recording, playProgress, color }: Props) {
  const bars = Array.from({ length: WAVE_BARS }, (_, i) => levels[i] ?? 0);
  const recorded = levels.length;
  return (
    <div className="flex h-16 items-center justify-center gap-[3px]" aria-hidden="true">
      {bars.map((level, i) => {
        const lit = recording ? i < recorded : playProgress > 0 && i < playProgress * Math.max(recorded, 1);
        return (
          <span
            key={i}
            className="w-[5px] rounded-full transition-[height] duration-75"
            style={{
              height: `${Math.max(10, Math.round(level * 100))}%`,
              background: lit ? color : i < recorded ? "var(--line-strong)" : "var(--line)",
            }}
          />
        );
      })}
    </div>
  );
}
