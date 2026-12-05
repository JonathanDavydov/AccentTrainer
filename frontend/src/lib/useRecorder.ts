"use client";

import { useEffect, useRef, useState } from "react";

export type RecorderState = "idle" | "recording" | "error";

/** How many bars the waveform has: one loudness reading each, drawn left to right. */
export const WAVE_BARS = 128;
const WAVE_EVERY_MS = 20; // 128 × 20ms ≈ 2.6s across; recording stops when the last bar is drawn
// Bar height from the loudest sample, on a decibel scale like hearing: -50 dB (room hush) → 0, 0 dB → 1.
// Loud speech lands around 0.7–0.95 instead of clipping at the top, and quiet sounds still show.
const FLOOR_DB = -50;
const loudness = (peak: number) => Math.max(0, Math.min(1, 1 - (20 * Math.log10(peak + 1e-6)) / FLOOR_DB));
const silent = () => Array<number>(WAVE_BARS).fill(0);
/** The readings so far, padded with silence on the right. */
const padded = (history: number[]) => [...history, ...Array<number>(WAVE_BARS - history.length).fill(0)];

/**
 * Records from the microphone with MediaRecorder and hands back the blob as-is (the backend converts formats).
 *
 * While recording, each loudness reading (0–1) is written to the next bar from the left, so `levels` draws
 * the recording left to right like an audio editor's waveform, and its shape stays after you stop.
 * Recording stops by itself when it reaches the last bar (about 2.6 seconds), or when you call `stop`.
 * Playing it back lights the bars up left to right in step with the audio: `lit` is how many bars,
 * from the left, are lit.
 */
export function useRecorder(onDone: (audio: Blob) => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(silent);
  const [playing, setPlaying] = useState(false);
  const [lit, setLit] = useState(0);
  const historyRef = useRef<number[]>([]); // every reading of the current take, one per bar
  const playTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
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
      if (playTimerRef.current) clearInterval(playTimerRef.current);
      playerRef.current?.pause();
      stopMeter();
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") rec.stop();
    },
    [],
  );
  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl]);

  /** Measures the mic's loudness every bar and writes it to the next bar; stops recording at the last one. */
  function startMeter(stream: MediaStream) {
    stopMeter();
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512; // ~11ms window, close to the 20ms bar, so it reacts instantly
    ctx.createMediaStreamSource(stream).connect(analyser); // not to the speakers: that would echo
    const samples = new Float32Array(analyser.fftSize);
    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      for (const s of samples) peak = Math.max(peak, Math.abs(s));
      const history = historyRef.current;
      if (history.length >= WAVE_BARS) return; // already full; the recorder is stopping
      history.push(loudness(peak)); // raw, unsmoothed: each bar shows exactly its own moment
      setLevels(padded(history));
      setLit(history.length);
      if (history.length === WAVE_BARS) stop(); // reached the last bar
    };
    // A plain interval rather than requestAnimationFrame, which browsers pause in background tabs.
    meterRef.current = { ctx, timer: setInterval(tick, WAVE_EVERY_MS) };
  }

  /** Stops measuring; the bars keep the recording's shape. */
  function stopMeter() {
    const meter = meterRef.current;
    if (!meter) return;
    clearInterval(meter.timer);
    void meter.ctx.close();
    meterRef.current = null;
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
      setLit(0); // the shape stays, greyed, until it's played back
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType });
      setAudioUrl(URL.createObjectURL(blob));
      setState("idle");
      onDoneRef.current(blob);
    };
    recorderRef.current = rec;
    rec.start();
    stopPlayback();
    historyRef.current = [];
    setLevels(silent());
    setLit(0);
    startMeter(stream);
    setState("recording");
    // The meter stops recording at the last bar; this timer is only a backstop if it lags.
    timerRef.current = setTimeout(stop, WAVE_BARS * WAVE_EVERY_MS + 1000);
  }

  function stop() {
    if (timerRef.current) clearTimeout(timerRef.current);
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }

  /** Plays the last recording back, lighting the bars left to right as it goes. */
  function play() {
    if (!audioUrl || state === "recording") return;
    stopPlayback();
    const audio = new Audio(audioUrl);
    playerRef.current = audio;
    // Each bar is WAVE_EVERY_MS long. (Uses that rather than the file's duration, which browsers often
    // report as Infinity for fresh recordings.)
    const bars = historyRef.current.length;
    playTimerRef.current = setInterval(() => {
      setLit(Math.min(bars, Math.ceil((audio.currentTime * 1000) / WAVE_EVERY_MS)));
    }, WAVE_EVERY_MS);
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
    if (playTimerRef.current) clearInterval(playTimerRef.current);
    playTimerRef.current = null;
    setLit(0);
    setPlaying(false);
  }

  return { state, error, audioUrl, levels, lit, playing, start, stop, play, stopPlayback };
}
