// Typed client for the AccentTrainer API. Keep in sync with CLAUDE.md "API contract".

export type L1 = "arabic" | "mandarin" | "hindi" | "korean" | "spanish" | "vietnamese";

export type PhonemeStatus = "ok" | "close" | "wrong" | "missing" | "extra";

export interface PhonemeResult {
  expected: string | null;
  heard: string | null;
  status: PhonemeStatus;
  score: number | null;
  word_index: number;
  tip_id: string | null;
}

export interface AnalyzeResponse {
  target_text: string;
  l1: L1;
  words: { text: string; score: number }[];
  phonemes: PhonemeResult[];
  overall: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function analyze(audio: Blob, targetText: string, l1: L1): Promise<AnalyzeResponse> {
  const form = new FormData();
  form.append("audio", audio, "recording.webm");
  form.append("target_text", targetText);
  form.append("l1", l1);

  const res = await fetch(`${API_URL}/analyze`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`analyze failed: ${res.status} ${await res.text()}`);
  return res.json();
}
