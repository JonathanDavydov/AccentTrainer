type Mood = "happy" | "cheer" | "oops";

export function Mascot({ mood = "happy", size = 88, className = "" }: { mood?: Mood; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
      <ellipse cx="50" cy="93" rx="26" ry="4" fill="#1d2433" opacity="0.08" />
      <path
        d="M50 14c20 0 33 14 33 34 0 22-14 38-33 38S17 70 17 48c0-20 13-34 33-34Z"
        fill="#ffffff"
        stroke="#cdd5e2"
        strokeWidth="2.5"
      />
      <path d="M30 22c4-5 10-8 16-8" stroke="#e1e7f0" strokeWidth="4" strokeLinecap="round" fill="none" />
      {mood === "cheer" ? (
        <>
          <path d="M35 44q5-6 10 0" stroke="#1d2433" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M55 44q5-6 10 0" stroke="#1d2433" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx="40" cy="45" r="5.5" fill="#1d2433" />
          <circle cx="60" cy="45" r="5.5" fill="#1d2433" />
          <circle cx="42" cy="43" r="1.8" fill="#fff" />
          <circle cx="62" cy="43" r="1.8" fill="#fff" />
        </>
      )}
      <ellipse cx="31" cy="56" rx="5" ry="3" fill="#ffb3c4" opacity="0.8" />
      <ellipse cx="69" cy="56" rx="5" ry="3" fill="#ffb3c4" opacity="0.8" />
      {mood === "oops" ? (
        <ellipse cx="50" cy="60" rx="4" ry="3.5" fill="#1d2433" />
      ) : (
        <path d="M42 56q8 9 16 0" stroke="#1d2433" strokeWidth="3.5" strokeLinecap="round" fill={mood === "cheer" ? "#ff8fa8" : "none"} />
      )}
      <path d="M87 38q5 10 0 20" stroke="#4c5bf5" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <path d="M93 32q8 16 0 32" stroke="#4c5bf5" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.5" />
    </svg>
  );
}
