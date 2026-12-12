import { CourseMap, StartLink } from "@/components/CourseMap";

export default function Home() {
  return (
    <div className="flex flex-col gap-14">
      <section className="flex flex-col gap-4">
        <h1 className="max-w-[18ch] font-display text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">
          Say it. Hear what&apos;s off. Fix <span className="word-highlight">one sound</span> at a time.
        </h1>
        <p className="max-w-[60ch] text-lg text-ink-soft">
          Spanish and English swap a handful of sounds. Record a word, and we&apos;ll show you exactly which sound slipped and how to fix it.
        </p>
        <div>
          <StartLink />
        </div>
      </section>
      <CourseMap />
    </div>
  );
}
