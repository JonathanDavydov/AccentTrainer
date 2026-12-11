"use client";

import Link from "next/link";
import { useProgress } from "@/lib/progress";
import { BoltIcon, FlameIcon } from "./Icons";

export function AppHeader() {
  const { streak, xp } = useProgress();
  return (
    <header className="sticky top-0 z-30 border-b-2 border-line bg-surface/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-black tracking-tight">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-brand text-lg text-white shadow-[0_3px_0_var(--brand-edge)]">
            ð
          </span>
          AccentTrainer
        </Link>
        <div className="ml-auto flex items-center gap-4 font-extrabold">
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
        </div>
      </div>
    </header>
  );
}
