// Splits every word the lessons ask learners to say into the letters of each sound
// ("three" -> th|r|ee), so the say screen can underline every sound.
//
// It asks the running backend which sounds it expects for each word (the same espeak
// output it grades against), lines the letters up with those sounds, checks that every
// [bracket] in course.ts is exactly one sound, and writes src/lib/soundSplits.ts.
//
// Usage (backend running): node scripts/sound-splits.mjs [backend URL, default http://localhost:8000]
// Re-run it after changing the lesson texts in course.ts.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const API = process.argv[2] ?? "http://localhost:8000";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const COURSE = `${ROOT}src/lib/course.ts`;
const OUT = `${ROOT}src/lib/soundSplits.ts`;

// Letters that can spell each sound. Earlier entries are not preferred; any listed spelling scores the same.
const SPELL = {
  b: ["b", "bb"], d: ["d", "dd", "ed"], f: ["f", "ff", "ph", "gh"], ɡ: ["g", "gg", "gu"], g: ["g", "gg", "gu"], h: ["h", "wh"],
  dʒ: ["j", "g", "ge", "dge", "gi"], k: ["k", "c", "ck", "ch", "q", "cc"], l: ["l", "ll"], m: ["m", "mm"],
  n: ["n", "nn", "kn", "gn"], ŋ: ["ng", "n"], p: ["p", "pp"], ɹ: ["r", "rr", "wr"], s: ["s", "ss", "c", "sc"],
  ʃ: ["sh", "ti", "ci", "ch", "s"], t: ["t", "tt", "ed"], tʃ: ["ch", "tch", "t"], θ: ["th"], ð: ["th"],
  v: ["v", "f"], w: ["w", "wh", "u"], j: ["y"], z: ["z", "zz", "s", "ss"], ɾ: ["t", "tt", "d", "dd"],
  ɪ: ["i", "y", "e", "ui", "ee", "u"], iə: ["e", "ea", "ee"], iː: ["ee", "ea", "e", "ie", "ey", "y", "i", "ei"], i: ["y", "ey", "ee", "i", "e"],
  ɛ: ["e", "ea", "a", "ai", "ie"], æ: ["a"], ɑː: ["a", "o", "al"], ʌ: ["u", "o", "ou", "oe"], ʊ: ["oo", "u", "ou"],
  uː: ["oo", "u", "ew", "ue", "ui", "o", "ou", "oe"], ɔː: ["aw", "au", "o", "a", "al", "ough"],
  ə: ["a", "e", "o", "u", "i", "ou"], ɐ: ["a", "u", "o"], əl: ["le", "al", "el", "l"], ɚ: ["er", "or", "ur", "ar", "re", "our"], ɜː: ["er", "ir", "ur", "ear", "or"],
  ᵻ: ["e", "i"], eɪ: ["a", "ay", "ai", "ey", "ei", "ea"], aɪ: ["i", "y", "igh", "ie", "eye", "uy"],
  oʊ: ["o", "oa", "ow", "oe", "ou"], aʊ: ["ou", "ow"], ɔɪ: ["oi", "oy"],
  ɑːɹ: ["ar"], ɔːɹ: ["or", "oor", "our", "oar", "ar"], ɛɹ: ["ar", "air", "er", "ear"], ɪɹ: ["er", "eer", "ear"],
  ʊɹ: ["our", "oor", "ur"], aɪɚ: ["ire"], aʊɚ: ["our"],
};
// Letters that spell two sounds at once ("x" in "box" is k+s).
const SPELL2 = { "k s": ["x"], "ɡ z": ["x"], "j uː": ["u", "ew", "eu"], "k w": ["qu"], "w ʌ": ["o"] };

// A silent "e" (love, nose, share) joins the letters just before it.
const known = (chunk, sounds) => {
  const list = sounds.length === 1 ? SPELL[sounds[0]] : SPELL2[sounds.join(" ")];
  if (!list) return false;
  return list.includes(chunk) || (chunk.length > 1 && chunk.endsWith("e") && list.includes(chunk.slice(0, -1)));
};

/** Best split of `letters` into one part per sound. `spans` are [start, end) bracket ranges that must each be one part. */
function align(letters, sounds, spans) {
  const n = letters.length, m = sounds.length;
  // A part may not cut through a bracket, and may not run past a bracket's edge.
  const allowed = (i, k) => spans.every(([s, e]) => (k <= s || i >= e) || (i === s && k === e));
  const best = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
  best[0][0] = { score: 0, parts: [], unsure: 0 };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= m; j++) {
      const here = best[i][j];
      if (!here) continue;
      for (let a = 1; a <= 4 && i + a <= n; a++) {
        if (!allowed(i, i + a)) continue;
        const chunk = letters.slice(i, i + a);
        // b = 0 is a silent "e" that can't join its neighbour because that neighbour is a bracket (fi[v]e).
        for (let b = chunk === "e" ? 0 : 1; b <= 2 && j + b <= m; b++) {
          const ok = b === 0 || known(chunk, sounds.slice(j, j + b));
          const score = here.score + (b === 0 ? -1 : ok ? (b === 1 ? 3 : 2) : -6 - a - 2 * b);
          const cand = best[i + a][j + b];
          if (!cand || score > cand.score) {
            best[i + a][j + b] = { score, parts: [...here.parts, { chunk, n: b }], unsure: here.unsure + (ok ? 0 : 1) };
          }
        }
      }
    }
  }
  return best[n][m];
}

// --- Collect the texts learners say (words, the right side of pairs, sentences, examples).
const course = readFileSync(COURSE, "utf8");
const texts = [];
for (const line of course.split("\n")) {
  const field = line.match(/^\s*(words|pairs|sentences|example):/)?.[1];
  if (!field) continue;
  for (const [, s] of line.matchAll(/"([^"]*)"/g)) if (field !== "pairs" || s.includes("[")) texts.push(s);
}

// One entry per spelling, with every bracket range seen for it across the lessons.
const words = new Map();
const problems = [];
for (const text of texts) {
  for (const token of text.split(/\s+/).filter(Boolean)) {
    let letters = "", start = -1;
    const spans = [];
    for (const ch of token) {
      if (ch === "[") start = letters.length;
      else if (ch === "]") spans.push([start, letters.length]);
      else if (/[A-Za-z']/.test(ch)) letters += ch.toLowerCase();
    }
    if (!letters) continue;
    if (!/^[a-z]+(?:'[a-z]+)?$/.test(letters)) problems.push(`"${token}" in "${text}" is not one word for the backend`);
    const entry = words.get(letters) ?? { spans: [] };
    for (const s of spans) if (!entry.spans.some(([a, b]) => a === s[0] && b === s[1])) entry.spans.push(s);
    words.set(letters, entry);
  }
}

// --- Ask the backend which sounds it expects. One second of silence is enough: we only read `expected`.
function silentWav(seconds = 1, rate = 16000) {
  const data = rate * seconds * 2;
  const buf = Buffer.alloc(44 + data);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + data, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36);
  buf.writeUInt32LE(data, 40);
  return new Blob([buf], { type: "audio/wav" });
}

async function expectedSounds(batch) {
  const form = new FormData();
  form.append("audio", silentWav(), "silence.wav");
  form.append("target_text", batch.join(" "));
  form.append("l1", "spanish");
  const res = await fetch(`${API}/analyze`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`backend said ${res.status}: ${await res.text()}`);
  const out = batch.map(() => []);
  for (const p of (await res.json()).phonemes) if (p.expected !== null) out[p.word_index].push(p.expected);
  return out;
}

const list = [...words.keys()].sort();
const sounds = new Map();
for (let i = 0; i < list.length; ) {
  const batch = [];
  while (i < list.length && [...batch, list[i]].join(" ").length <= 190) batch.push(list[i++]);
  (await expectedSounds(batch)).forEach((s, k) => sounds.set(batch[k], s));
}

// --- Line up letters with sounds.
const lines = [];
const report = [];
for (const word of list) {
  const { spans } = words.get(word);
  const s = sounds.get(word);
  const result = align(word, s, spans);
  if (!result) {
    problems.push(`"${word}": a [bracket] can't be one sound of ${s.join(" ")}`);
    continue;
  }
  const split = result.parts.map((p) => (p.n === 0 ? `(${p.chunk})` : p.chunk + (p.n === 2 ? "+" : ""))).join("|");
  lines.push(`  ${/^[a-z]+$/.test(word) ? word : JSON.stringify(word)}: "${split}",`);
  report.push(`${result.unsure ? "CHECK " : "      "}${word.padEnd(10)} ${split.padEnd(16)} ${s.join(" ")}`);
}

writeFileSync(
  OUT,
  `// Generated by scripts/sound-splits.mjs from the backend's expected sounds. Re-run it after changing course.ts.
// Each word is split into the letters of each sound ("three" -> th|r|ee), so every sound gets its own underline.
// A "+" after a part means those letters spell two sounds (the "x" in "box").
// A part in (brackets) is silent and gets no underline (the "e" in "five").
export const SOUND_SPLITS: Record<string, string> = {
${lines.join("\n")}
};
`,
);

console.log(report.join("\n"));
console.log(`\n${lines.length} words written to src/lib/soundSplits.ts`);
if (problems.length) {
  console.log(`\nProblems:\n${problems.join("\n")}`);
  process.exitCode = 1;
}
