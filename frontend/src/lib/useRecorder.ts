"use client";

import { useEffect, useRef, useState } from "react";

export type RecorderState = "idle" | "recording" | "error";

/**
 * Records from the microphone with MediaRecorder and hands back the blob as-is
 * (the backend converts formats). Stops by itself after `maxMs`.
 */
export function useRecorder(onDone: (audio: Blob) => void, maxMs = 4000) {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Clean up: stop the mic and free the last recording when the page unmounts.
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") rec.stop();
    },
    [],
  );
  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl]);

  async function start() {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      setState("error");
      setError(e instanceof DOMException && e.name === "NotAllowedError"
        ? "Microphone access was blocked. Allow it in your browser's address bar and try again."
        : "No microphone found.");
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType });
      setAudioUrl(URL.createObjectURL(blob));
      setState("idle");
      onDoneRef.current(blob);
    };
    recorderRef.current = rec;
    rec.start();
    setState("recording");
    timerRef.current = setTimeout(stop, maxMs);
  }

  function stop() {
    if (timerRef.current) clearTimeout(timerRef.current);
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }

  return { state, error, audioUrl, start, stop };
}
