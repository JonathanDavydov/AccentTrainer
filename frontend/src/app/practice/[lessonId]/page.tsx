import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LESSONS, getLesson, nextLesson } from "@/lib/lessons";
import { LessonPlayer } from "@/components/LessonPlayer";

export function generateStaticParams() {
  return LESSONS.map((l) => ({ lessonId: l.id }));
}

export async function generateMetadata({ params }: PageProps<"/practice/[lessonId]">): Promise<Metadata> {
  const lesson = getLesson((await params).lessonId);
  return { title: lesson ? `${lesson.title} · AccentTrainer` : "AccentTrainer" };
}

// Reading `params` happens inside <Suspense> so navigation can show the page shell
// straight away (Next 16 "instant navigation"; see next/dist/docs/01-app/02-guides/instant-navigation.md).
export default function LessonPage({ params }: PageProps<"/practice/[lessonId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" aria-label="Loading lesson" />}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: { params: PageProps<"/practice/[lessonId]">["params"] }) {
  const { lessonId } = await params;
  const lesson = getLesson(lessonId);
  if (!lesson) notFound();
  return <LessonPlayer key={lesson.id} lesson={lesson} nextLessonId={nextLesson(lessonId)?.id ?? null} />;
}
