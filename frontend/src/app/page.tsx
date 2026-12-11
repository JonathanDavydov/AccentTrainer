import { AppHeader } from "@/components/AppHeader";
import { LessonPath } from "@/components/LessonPath";

export default function Home() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-8">
        <h1 className="text-3xl leading-tight font-black tracking-tight">Seven sounds Spanish speakers mix up in English</h1>
        <p className="mt-2 text-lg text-ink-soft">Pick a sound, say four words out loud, and see exactly which sound slipped.</p>
        <LessonPath />
      </main>
    </>
  );
}
