type P = { className?: string };

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const EarIcon = ({ className = "size-6" }: P) => (
  <svg {...base} className={className}>
    <path d="M6 8.5a6 6 0 0 1 12 0c0 3.5-2.5 4.5-3.5 6.5S13.5 20 11 20a3 3 0 0 1-3-3" />
    <path d="M15 8.5a3 3 0 0 0-6 0c0 1.2.8 1.8 1.5 2.3" />
  </svg>
);

export const SlowIcon = ({ className = "size-7" }: P) => (
  <svg {...base} className={className}>
    <path d="M3 16h14a4 4 0 0 0 0-8c-2 0-3 1-4 2" />
    <path d="M4 16a6 6 0 0 1 11-3.3" />
    <path d="M6 16v3M14 16v3M19 10.5 21 9" />
  </svg>
);

export const LockIcon = ({ className = "size-6" }: P) => (
  <svg {...base} className={className}>
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export const ChevronsIcon = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 5l5 4 5-4M5 11l5 4 5-4" />
  </svg>
);
