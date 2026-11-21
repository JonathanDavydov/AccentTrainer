"use client";

import { useEffect, useRef, useState } from "react";

export type RecorderState = "idle" | "recording" | "error";

/** How many bars the waveform has: one loudness reading each, newest on the right. */
export const WAVE_BARS = 64;
const WAVE_EVERY_MS = 60; // 64 × 60ms ≈ 3.8s, about one recording
const LEVEL_GAIN = 5; // normal speech lands around 0.3–0.9 after this
const silent = () => Array<number>(WAVE_BARS).fill(0);

/**
 * Records from the microphone with MediaRecorder and hands back the blob as-is
 * (the backend converts formats). Stops by itself after `maxMs`.
 * While recording or playing back, `levels` holds recent loudness readings (0–1, oldest first)
 * for the waveform bars: louder speech makes taller bars.
 */
export function useRecorder(onDone: (audio: Blob) => void, maxMs = 4000) {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(silent);
  const [playing, setPlaying] = useState(false);
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const meterRef = useRef<{ ctx: AudioContext; timer: ReturnType<typeof setInterval> } | null>(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Clean up: stop the mic and free the last recording when the page unmounts.
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      playerRef.current?.pause();
      stopMeter();
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") rec.stop();
    },
    [],
  );
  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl]);

  /**
   * Measures loudness many times a second and pushes it onto `levels`.
   * `connect` builds the audio source (the mic, or the recording being played back);
   * `toSpeakers` also sends it to the speakers, which playback needs and the mic must not do (echo).
   */
  function startMeter(connect: (ctx: AudioContext) => AudioNode, toSpeakers = false) {
    stopMeter();
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    connect(ctx).connect(analyser);
    if (toSpeakers) analyser.connect(ctx.destination);
    const samples = new Float32Array(analyser.fftSize);
    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const s of samples) sum += s * s;
      const level = Math.min(1, Math.sqrt(sum / samples.length) * LEVEL_GAIN);
      setLevels((prev) => [...prev.slice(1), level]);
    };
    // A plain interval rather than requestAnimationFrame, which browsers pause in background tabs.
    meterRef.current = { ctx, timer: setInterval(tick, WAVE_EVERY_MS) };
  }

  function stopMeter() {
    const meter = meterRef.current;
    if (!meter) return;
    clearInterval(meter.timer);
    void meter.ctx.close();
    meterRef.current = null;
    setLevels(silent());
  }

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
      stopMeter();
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType });
      setAudioUrl(URL.createObjectURL(blob));
      setState("idle");
      onDoneRef.current(blob);
    };
    recorderRef.current = rec;
    rec.start();
    stopPlayback();
    startMeter((ctx) => ctx.createMediaStreamSource(stream));
    setState("recording");
    timerRef.current = setTimeout(stop, maxMs);
  }

  function stop() {
    if (timerRef.current) clearTimeout(timerRef.current);
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }

  /** Plays the last recording back, with the waveform moving along to it. */
  function play() {
    if (!audioUrl || state === "recording") return;
    stopPlayback();
    const audio = new Audio(audioUrl);
    playerRef.current = audio;
    startMeter((ctx) => ctx.createMediaElementSource(audio), true);
    audio.onended = stopPlayback;
    setPlaying(true);
    void audio.play();
  }

  function stopPlayback() {
    const audio = playerRef.current;
    if (!audio) return;
    audio.onended = null;
    audio.pause();
    playerRef.current = null;
    stopMeter();
    setPlaying(false);
  }

  return { state, error, audioUrl, levels, playing, start, stop, play, stopPlayback };
}
