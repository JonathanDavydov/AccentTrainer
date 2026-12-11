"use client";

import Link from "next/link";
import { useProgress } from "@/lib/progress";
import { BoltIcon, FlameIcon } from "./Icons";
import { Mascot } from "./Mascot";

export function AppHeader() {
  const { streak, xp } = useProgress();
  return (
    <header className="sticky top-0 z-30 border-b-2 border-line bg-surface/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-xl items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-black tracking-tight">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-brand text-lg text-white shadow-[0_3px_0_var(--brand-edge)]">
            ð
          </span>
          <span className="hidden sm:inline">AccentTrainer</span>
        </Link>
        <Link
          href="/courses"
          className="flex items-center gap-1.5 rounded-xl border-2 border-line-strong bg-surface px-2.5 py-1 text-sm font-extrabold hover:border-brand"
          title="Your course: English for Spanish speakers"
        >
          ES <span aria-hidden="true">→</span> EN
          <span className="sr-only">, change course</span>
        </Link>
        <div className="ml-auto flex items-center gap-3 font-extrabold">
          <span className="flex items-center gap-1" title={`${streak}-day streak`}>
            <FlameIcon />
            <span className="sr-only">Streak:</span>
            {streak}
          </span>
          <span className="flex items-center gap-1" title={`${xp} XP`}>
            <BoltIcon />
            <span className="sr-only">XP:</span>
            {xp}
          </span>
          <Link href="/profile" aria-label="Your profile" className="grid size-10 place-items-center overflow-hidden rounded-full border-2 border-line-strong bg-[#e9f3ff] hover:border-brand">
            <Mascot size={38} />
          </Link>
        </div>
      </div>
    </header>
  );
}
