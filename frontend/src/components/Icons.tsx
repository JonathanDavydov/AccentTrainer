type P = { className?: string };

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const MicIcon = ({ className = "size-9" }: P) => (
  <svg {...base} className={className}>
    <rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v4" />
  </svg>
);

export const StopIcon = ({ className = "size-8" }: P) => (
  <svg {...base} className={className}>
    <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
  </svg>
);

export const SpeakerIcon = ({ className = "size-7" }: P) => (
  <svg {...base} className={className}>
    <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);

export const SlowIcon = ({ className = "size-7" }: P) => (
  <svg {...base} className={className}>
    <path d="M3 16h14a4 4 0 0 0 0-8c-2 0-3 1-4 2" />
    <path d="M4 16a6 6 0 0 1 11-3.3" />
    <path d="M6 16v3M14 16v3M19 10.5 21 9" />
  </svg>
);

export const PlayIcon = ({ className = "size-6" }: P) => (
  <svg {...base} className={className}>
    <path d="M7 5v14l12-7Z" fill="currentColor" />
  </svg>
);

export const CloseIcon = ({ className = "size-7" }: P) => (
  <svg {...base} className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const CheckIcon = ({ className = "size-6" }: P) => (
  <svg {...base} className={className} strokeWidth={3.2}>
    <path d="M5 12.5 10 17l9-10" />
  </svg>
);

export const FlameIcon = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 2c1 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.3-4.3 2.6-5.6.3 1.8 1 2.9 2.1 3.4C11 8 10.6 5 12 2Z"
      fill="#ff8a1f"
    />
    <path d="M12 12c.6 1.6 2.6 2.4 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.3.7-2.2 1.4-2.8.2.8.5 1.2 1 1.4.1-1.1.2-2.2.2-3.2Z" fill="#ffd166" />
  </svg>
);

export const BoltIcon = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-6.5L13.5 2Z" fill="#f5b700" stroke="#d99a00" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

export const SparkleIcon = ({ className = "size-8" }: P) => (
  <svg {...base} className={className}>
    <path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z" fill="currentColor" />
    <path d="M19 3v3M17.5 4.5h3" />
  </svg>
);

export const HeadphonesIcon = ({ className = "size-8" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
    <rect x="3" y="14" width="5" height="7" rx="2" fill="currentColor" />
    <rect x="16" y="14" width="5" height="7" rx="2" fill="currentColor" />
  </svg>
);

export const ChatIcon = ({ className = "size-8" }: P) => (
  <svg {...base} className={className}>
    <path d="M4 5h16v11H9l-5 4V5Z" fill="currentColor" />
  </svg>
);

export const TrophyIcon = ({ className = "size-8" }: P) => (
  <svg {...base} className={className}>
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" fill="currentColor" />
    <path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8" />
  </svg>
);

export const LockIcon = ({ className = "size-7" }: P) => (
  <svg {...base} className={className}>
    <rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export const BulbIcon = ({ className = "size-6" }: P) => (
  <svg {...base} className={className}>
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" />
  </svg>
);
