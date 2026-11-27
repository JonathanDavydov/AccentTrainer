import Link from "next/link";
import { LESSONS } from "@/lib/lessons";
import { lessonLetters } from "@/lib/soundNames";

export default function Home() {
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h1 className="max-w-[18ch] font-display text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">
          Say it. Hear what&apos;s off. Fix <span className="word-highlight">one sound</span> at a time.
        </h1>
        <p className="max-w-[60ch] text-lg text-ink-soft">
          Spanish and English swap a handful of sounds. Record a word, and we&apos;ll show you exactly which sound slipped and how to fix it.
        </p>
        <div>
          <Link href="/practice" className="inline-block rounded-xl bg-brand px-5 py-3 font-bold text-brand-ink hover:opacity-90">
            Start practicing
          </Link>
        </div>
      </section>

      <section aria-label="Sounds you'll practice" className="flex flex-wrap gap-2">
        {LESSONS.map((l) => (
          <span key={l.id} className="rounded-lg border border-line px-3 py-1.5 font-bold">
            {lessonLetters(l.sounds)}
          </span>
        ))}
      </section>
    </div>
  );
}
