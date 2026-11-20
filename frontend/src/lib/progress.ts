// Lesson progress, saved in this browser only (localStorage) until the backend
// has POST /api/lessons/{id}/complete and user accounts.

export interface LessonProgress {
  completed: boolean;
  /** Average of the best score on each word, 0–1. */
  bestScore: number;
}

const KEY = "accenttrainer.progress";

export function loadProgress(): Record<string, LessonProgress> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveLessonResult(lessonId: string, score: number) {
  try {
    const all = loadProgress();
    const prev = all[lessonId];
    all[lessonId] = { completed: true, bestScore: Math.max(prev?.bestScore ?? 0, score) };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Private mode or storage blocked: progress just isn't remembered.
  }
}
