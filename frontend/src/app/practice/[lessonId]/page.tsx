import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ALL_LESSONS, findLesson, nextLessonId } from "@/lib/course";
import { LessonPlayer } from "@/components/LessonPlayer";

export function generateStaticParams() {
  return ALL_LESSONS.map(({ lesson }) => ({ lessonId: lesson.id }));
}

export async function generateMetadata({ params }: PageProps<"/practice/[lessonId]">): Promise<Metadata> {
  const found = findLesson((await params).lessonId);
  return { title: found ? `${found.unit.title}: ${found.lesson.title} · AccentTrainer` : "AccentTrainer" };
}

export default function LessonPage({ params }: PageProps<"/practice/[lessonId]">) {
  return (
    <Suspense fallback={<div className="flex-1" aria-label="Loading lesson" />}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: { params: PageProps<"/practice/[lessonId]">["params"] }) {
  const { lessonId } = await params;
  const found = findLesson(lessonId);
  if (!found) notFound();
  return <LessonPlayer key={lessonId} unit={found.unit} lesson={found.lesson} nextLessonId={nextLessonId(lessonId)} />;
}
