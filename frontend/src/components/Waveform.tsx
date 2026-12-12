/** Bars laid out left to right in recording order; the first `lit` are blue. Grey resting pattern before recording. */
export function Waveform({ levels, active, lit }: { levels: number[]; active: boolean; lit: number }) {
  const resting = !active && levels.every((v) => v === 0);
  const shown = resting ? restingBars(levels.length) : levels;
  return (
    <div className="flex h-24 items-center justify-between" aria-hidden="true">
      {shown.map((level, i) => (
        <span
          key={i}
          className={`w-[2px] rounded-full ${!resting && i < lit ? "bg-brand" : "bg-ink-soft/50"}`}
          style={{ height: `${Math.max(3, Math.round(level * 100))}%` }}
        />
      ))}
    </div>
  );
}

function restingBars(n: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const envelope = 0.45 + 0.55 * Math.sin(Math.PI * t);
    const jitter = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43));
    return envelope * jitter;
  });
}
