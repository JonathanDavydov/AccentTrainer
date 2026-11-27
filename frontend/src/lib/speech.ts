/** Reads text aloud with the browser's built-in voice (reference audio for now). */
export function speak(text: string, rate = 0.8) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate;
  speechSynthesis.speak(u);
}
