"use client";

import { useSyncExternalStore } from "react";

export interface Progress {
  name: string;
  xp: number;
  streak: number;
  lastDay: string | null;
  lessons: Record<string, { completed: boolean; bestAccuracy: number }>;
}

const KEY = "accenttrainer.progress.v2";
const EVENT = "accenttrainer:progress";
const EMPTY: Progress = { name: "", xp: 0, streak: 0, lastDay: null, lessons: {} };

let cachedRaw: string | null = null;
let cached: Progress = EMPTY;

function read(): Progress {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    cached = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    cached = EMPTY;
  }
  return cached;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function recordLesson(lessonId: string, xpEarned: number, accuracy: number): Progress {
  const prev = read();
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  const streak = prev.lastDay === today ? prev.streak : prev.lastDay === yesterday ? prev.streak + 1 : 1;
  const best = prev.lessons[lessonId]?.bestAccuracy ?? 0;
  return write({
    ...prev,
    xp: prev.xp + xpEarned,
    streak,
    lastDay: today,
    lessons: { ...prev.lessons, [lessonId]: { completed: true, bestAccuracy: Math.max(best, accuracy) } },
  });
}

export function setName(name: string) {
  write({ ...read(), name: name.trim().slice(0, 30) });
}

export function resetProgress() {
  write({ ...EMPTY, name: read().name });
}

function write(next: Progress): Progress {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
  return next;
}
