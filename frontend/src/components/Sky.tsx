function Cloud({ className, scale = 1 }: { className: string; scale?: number }) {
  return (
    <svg viewBox="0 0 120 50" width={120 * scale} height={50 * scale} className={`absolute ${className}`} aria-hidden="true">
      <path d="M20 44h82a16 16 0 0 0-4-31 22 22 0 0 0-41-6 17 17 0 0 0-29 12A13 13 0 0 0 20 44Z" fill="#fff" />
    </svg>
  );
}

export function Sky() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#cfe6ff_0%,#e9f3ff_38%,#f4f7fb_70%)]" />
      <div className="absolute -top-24 right-[-6rem] size-72 rounded-full bg-[radial-gradient(circle,#fff6c9_0%,#fff6c900_70%)]" />
      <Cloud className="cloud-drift top-24 left-[-140px]" scale={1.2} />
      <Cloud className="cloud-drift cloud-slow top-56 left-[-160px] opacity-80" scale={0.8} />
      <Cloud className="cloud-drift cloud-slower top-[26rem] left-[-180px] opacity-70" scale={1.5} />
      <svg viewBox="0 0 1440 220" preserveAspectRatio="none" className="absolute bottom-0 h-40 w-full" aria-hidden="true">
        <path d="M0 140C240 80 420 90 640 130s420 50 800-30v110H0Z" fill="#d6efd9" />
        <path d="M0 175c300-45 520-35 760-5s420 30 680-15v65H0Z" fill="#c2e6c7" />
      </svg>
    </div>
  );
}
