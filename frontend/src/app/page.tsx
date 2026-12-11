import { AppHeader } from "@/components/AppHeader";
import { CourseMap } from "@/components/CourseMap";
import { Mascot } from "@/components/Mascot";
import { Sky } from "@/components/Sky";

export default function Home() {
  return (
    <>
      <Sky />
      <AppHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-8">
        <div className="mb-10 flex items-end gap-3">
          <Mascot size={84} className="mascot-bob shrink-0" />
          <div className="relative mb-6 rounded-2xl border-2 border-line-strong bg-surface px-4 py-3 shadow-[0_3px_0_var(--line-strong)]">
            <p className="font-bold leading-snug">
              Hi, I’m Echo! Let’s fix the seven English sounds Spanish speakers mix up most, one sound at a time.
            </p>
          </div>
        </div>
        <CourseMap />
      </main>
    </>
  );
}
