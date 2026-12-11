let ctx: AudioContext | null = null;

function tone(freq: number, start: number, length: number, gain = 0.12, type: OscillatorType = "sine") {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ctx.currentTime + start;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export function playSfx(kind: "pass" | "miss" | "complete") {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    return;
  }
  if (kind === "pass") {
    tone(660, 0, 0.18);
    tone(990, 0.09, 0.28);
  } else if (kind === "miss") {
    tone(300, 0, 0.22, 0.08, "triangle");
    tone(240, 0.12, 0.3, 0.08, "triangle");
  } else {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.35));
  }
}
