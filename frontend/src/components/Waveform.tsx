/**
 * The sound wave: thin rounded bars that grow up and down from the middle.
 * While recording or playing back, the bars show recent loudness in blue, spreading out from
 * the centre (newest in the middle). Otherwise it shows a fixed grey "resting" pattern, so it always reads as
 * a sound wave rather than a divider.
 */
export function Waveform({ levels, active }: { levels: number[]; active: boolean }) {
  const silent = levels.every((v) => v === 0);
  const shown = !active && silent ? restingBars(levels.length) : fromTheMiddle(levels);
  return (
    <div className="flex h-24 items-center justify-between" aria-hidden="true">
      {shown.map((level, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full transition-[height] duration-100 ${active ? "bg-brand" : "bg-ink-soft/50"}`}
          // Rounded so the server and browser render identical HTML.
          style={{ height: `${Math.max(6, Math.round(level * 100))}%` }}
        />
      ))}
    </div>
  );
}

/**
 * Lays the readings out from the centre: the newest sound sits in the middle and older
 * readings move outwards, mirrored on both sides.
 */
function fromTheMiddle(levels: number[]): number[] {
  const last = levels.length - 1;
  const centre = last / 2;
  return levels.map((_, i) => levels[last - Math.floor(Math.abs(i - centre))] ?? 0);
}

/** A fixed, voice-like pattern of bar heights (0–1): uneven, taller in the middle. */
function restingBars(n: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const envelope = 0.45 + 0.55 * Math.sin(Math.PI * t);
    const jitter = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43));
    return envelope * jitter;
  });
}
