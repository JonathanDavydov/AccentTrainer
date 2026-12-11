"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const WAVE_BARS = 40;
const BAR_MS = 80;
const MAX_MS = WAVE_BARS * BAR_MS;

export type RecorderState = "idle" | "recording";

export function useRecorder(onDone: (audio: Blob) => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const meterRef = useRef<{ ctx: AudioContext; timer: ReturnType<typeof setInterval> } | null>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const durationRef = useRef(0);
  const startedAtRef = useRef(0);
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
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(false);
    setPlayProgress(0);
  }, []);

  const stop = useCallback(() => {
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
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
          ? "Microphone access is blocked. Allow it from the icon in the address bar, then try again."
          : "No microphone found. Plug one in and try again.",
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
      stream.getTracks().forEach((t) => t.stop());
      durationRef.current = (performance.now() - startedAtRef.current) / 1000;
      setState("idle");
      if (unmountedRef.current) return;
      const blob = new Blob(chunks, { type: rec.mimeType });
      setAudioUrl(URL.createObjectURL(blob));
      onDoneRef.current(blob);
    };
    recorderRef.current = rec;

    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const history: number[] = [];
    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      for (const s of samples) peak = Math.max(peak, Math.abs(s));
      history.push(Math.max(0, Math.min(1, 1 + Math.log10(peak + 1e-4) / 2.5)));
      setLevels([...history]);
    };
    meterRef.current = { ctx, timer: setInterval(tick, BAR_MS) };

    setLevels([]);
    startedAtRef.current = performance.now();
    rec.start();
    setState("recording");
    stopTimerRef.current = setTimeout(stop, MAX_MS);
  }

  function play() {
    if (!audioUrl || state === "recording") return;
    stopPlayback();
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.onended = stopPlayback;
    audio.onerror = () => {
      stopPlayback();
      setError("Couldn't play your recording. Record it again.");
    };
    const step = () => {
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : durationRef.current;
      setPlayProgress(total ? Math.min(1, audio.currentTime / total) : 0);
      rafRef.current = requestAnimationFrame(step);
    };
    audio
      .play()
      .then(() => {
        setPlaying(true);
        rafRef.current = requestAnimationFrame(step);
      })
      .catch(() => {
        stopPlayback();
        setError("Couldn't play your recording. Record it again.");
      });
  }

  return { state, error, audioUrl, levels, playing, playProgress, start, stop, play, stopPlayback };
}
