/** Lesson progress with a count; the count is drawn twice so it stays readable where the green fill crosses it. */
export function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = (done / total) * 100;
  return (
    <div
      className="relative mt-12 h-[19px] overflow-hidden rounded-full bg-line"
      role="progressbar"
      aria-label={`${done} of ${total} done`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      <div className="h-full rounded-full bg-ok transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      <span className="absolute inset-0 grid place-items-center text-xs font-bold text-ink">
        {done}/{total}
      </span>
      <span
        className="absolute inset-0 grid place-items-center text-xs font-bold text-paper transition-[clip-path] duration-700 ease-out"
        style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
        aria-hidden="true"
      >
        {done}/{total}
      </span>
    </div>
  );
}
