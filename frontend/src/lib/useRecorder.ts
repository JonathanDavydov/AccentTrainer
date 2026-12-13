"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const WAVE_BARS = 128;
// Bar height on a decibel scale like hearing: -50 dB (room hush) → 0, 0 dB → 1.
const FLOOR_DB = -50;
const loudness = (peak: number) => Math.max(0, Math.min(1, 1 - (20 * Math.log10(peak + 1e-6)) / FLOOR_DB));
const silent = () => Array<number>(WAVE_BARS).fill(0);
const padded = (history: number[]) => [...history, ...Array<number>(WAVE_BARS - history.length).fill(0)];

export type RecorderState = "idle" | "recording";

/** Records until the waveform reaches its last bar (after `maxMs`) or `stop` is called. */
export function useRecorder(onDone: (audio: Blob) => void, maxMs = 2600) {
  const barMs = maxMs / WAVE_BARS;
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(silent);
  const [lit, setLit] = useState(0);
  const [playing, setPlaying] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const meterRef = useRef<{ ctx: AudioContext; timer: ReturnType<typeof setInterval> } | null>(null);
  const backstopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const playTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const historyRef = useRef<number[]>([]);
  const unmountedRef = useRef(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const stopMeter = useCallback(() => {
    const meter = meterRef.current;
    if (!meter) return;
    clearInterval(meter.timer);
    void meter.ctx.close();
    meterRef.current = null;
  }, []);

  const stopPlayback = useCallback(() => {
    if (playTimerRef.current) clearInterval(playTimerRef.current);
    playTimerRef.current = null;
    const audio = playerRef.current;
    if (audio) {
      audio.onended = null;
      audio.pause();
    }
    playerRef.current = null;
    setLit(0);
    setPlaying(false);
  }, []);

  const stop = useCallback(() => {
    if (backstopRef.current) clearTimeout(backstopRef.current);
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      stop();
      stopMeter();
      stopPlayback();
    };
  }, [stop, stopMeter, stopPlayback]);

  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl]);

  async function start() {
    setError(null);
    stopPlayback();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone access was blocked. Allow it in your browser's address bar and try again."
          : "No microphone found.",
      );
      return;
    }

    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setError("This browser can't record audio. Try Chrome, Edge or Safari.");
      return;
    }

    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stopMeter();
      setLit(0);
      stream.getTracks().forEach((t) => t.stop());
      setState("idle");
      if (unmountedRef.current) return;
      const blob = new Blob(chunks, { type: rec.mimeType });
      setAudioUrl(URL.createObjectURL(blob));
      onDoneRef.current(blob);
    };
    recorderRef.current = rec;

    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    historyRef.current = [];
    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      for (const s of samples) peak = Math.max(peak, Math.abs(s));
      const history = historyRef.current;
      if (history.length >= WAVE_BARS) return;
      history.push(loudness(peak));
      setLevels(padded(history));
      setLit(history.length);
      if (history.length === WAVE_BARS) stop();
    };
    meterRef.current = { ctx, timer: setInterval(tick, barMs) };

    setLevels(silent());
    setLit(0);
    rec.start();
    setState("recording");
    backstopRef.current = setTimeout(stop, maxMs + 1000);
  }

  /** Plays the last recording, lighting the bars left to right in step with the audio. */
  function play() {
    if (!audioUrl || state === "recording") return;
    stopPlayback();
    const audio = new Audio(audioUrl);
    playerRef.current = audio;
    const bars = historyRef.current.length;
    audio.onended = stopPlayback;
    audio
      .play()
      .then(() => {
        setPlaying(true);
        playTimerRef.current = setInterval(() => setLit(Math.min(bars, Math.ceil((audio.currentTime * 1000) / barMs))), barMs);
      })
      .catch(() => {
        stopPlayback();
        setError("Couldn't play your recording. Record it again.");
      });
  }

  return { state, error, audioUrl, levels, lit, playing, start, stop, play, stopPlayback };
}
