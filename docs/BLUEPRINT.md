# AccentTrainer — Blueprint

An AI pronunciation coach for non-native English speakers. The learner says a word or sentence into the microphone; the system works out *which sound* went wrong, *what it turned into*, and gives one short, physical tip to fix it — tuned to the learner's first language (L1).

> Examples: a Russian speaker says **this** as "zis" or "dis" (/ð/ → /z/, /d/). An Arabic or Vietnamese speaker says **pizza** as "bizza" (/p/ → /b/).

The clickable prototype lives in [`mockup/index.html`](../mockup/index.html). It records real audio but **simulates** the AI step using the same L1 error map described below.

---

## 1. Product

**Users:** adult learners (B1–C1) who can already communicate but want clearer pronunciation — job interviews, calls, presentations.

**Core loop**

1. Pick native language → the app loads that language's typical substitutions.
2. See a target word/sentence with its phonemes (IPA) and the trouble sound highlighted.
3. Hear a native model (TTS), then record.
4. Get feedback: score, "we heard: *zis*", per-phoneme colour strip, one tip, mouth diagram, minimal-pair drill.
5. Try again until it lands; progress per sound is tracked.

**MVP**
- 7 L1s (Russian, Arabic, Vietnamese, Spanish, Mandarin, Japanese, Hindi), ~10 trouble sounds, ~150 words + 30 sentences.
- Per-phoneme scoring, substitution detection, LLM-written tip.
- Progress per sound, simple adaptive ordering.

**Later**
- Word stress and sentence intonation, linking/connected speech.
- Free speech mode ("read this paragraph", "answer this question").
- Teacher dashboard, offline on-device model, mobile apps.

---

## 2. Architecture

```mermaid
flowchart LR
  subgraph Client [Web / mobile client]
    MIC[Mic capture<br/>16 kHz mono] --> VADc[Client VAD + trim]
    UI[Practice UI<br/>tiles, tips, drills]
    TTS[Native model audio]
  end

  VADc -- audio + target + L1 --> API[API gateway<br/>/analyze]
  API --> G2P
  API --> ASR
  subgraph SPEECH [Speech service - GPU]
    G2P[Target → phonemes<br/>CMUdict + G2P] --> ALIGN
    ASR[Phoneme recognizer<br/>wav2vec2 / XLS-R CTC] --> ALIGN[Forced alignment]
    ALIGN --> GOP[Per-phoneme GOP score]
    GOP --> DIFF[Substitution detector<br/>+ L1 error map]
  end
  DIFF -- structured diff --> LLM[Feedback LLM<br/>Claude]
  LLM -- tip text --> API
  API --> UI
  API --> DB[(Postgres<br/>users, attempts, scores)]
  API --> OBJ[(Object storage<br/>opt-in audio)]
  DB --> CUR[Curriculum engine<br/>next exercise]
  CUR --> UI
```

### Request flow (`POST /analyze`)

| Step | What happens | Notes |
|---|---|---|
| 1. Capture | Browser records via `MediaRecorder`, resamples to 16 kHz mono | Client-side VAD trims leading/trailing silence |
| 2. Target phonemes | Look up target text in CMUdict; fall back to a G2P model for unknown words | Store the expected phoneme sequence per exercise ahead of time |
| 3. Phoneme recognition | A CTC phoneme model (e.g. `wav2vec2-xlsr-53-espeak-cv-ft`) outputs per-frame phoneme posteriors | Phoneme-level, **not** word ASR — word ASR auto-corrects "zis" to "this" and hides the error |
| 4. Forced alignment | Align audio to the expected phonemes (CTC segmentation or Montreal Forced Aligner) | Gives a time span per target phoneme |
| 5. Scoring | Goodness of Pronunciation (GOP): log-posterior of the expected phoneme vs the best competing phoneme within its span | Map to 0–100; thresholds: ≥80 ok, 55–79 close, <55 wrong |
| 6. Substitution detection | For each low-scoring phoneme, take the top competing phoneme. If `(target → competitor)` is in the learner's L1 error map, label it a known substitution | Known patterns get specific tips; unknown ones get a generic tip |
| 7. Feedback | Send the structured diff (not audio) to Claude with the sound's tip library and the L1 | LLM writes 2–3 short sentences, picks one focus sound, suggests a drill |
| 8. Persist | Save attempt, per-phoneme scores; update mastery | Audio is kept only if the user opts in |

**Managed alternative for a faster MVP:** Azure Speech *Pronunciation Assessment* returns per-phoneme accuracy scores out of the box; steps 3–5 become one API call. Substitution detection (step 6) still needs our own logic, since it reports *that* a phoneme is wrong, not reliably *what* it became.

### Why an LLM at all?
Detection is deterministic (steps 3–6). The LLM is only used to turn `"/ð/ → /z/ in 'this', L1=Russian, attempt 3, previous score 48"` into a friendly, varied, encouraging nudge, and to adapt tone over repeated tries. The tip library constrains it so it doesn't invent phonetics.

---

## 3. The L1 error map

The heart of the "nudge in the right direction" behaviour. Each entry is a substitution a speaker of that L1 commonly makes.

| L1 | Target → typical substitute | Example |
|---|---|---|
| Russian | /ð/ → /z/, /d/ · /θ/ → /s/, /t/ · /w/ → /v/ · /ɪ/ → /iː/ | this → *zis*, think → *sink*, west → *vest* |
| Arabic | /p/ → /b/ · /v/ → /f/ | pizza → *bizza*, very → *fery* |
| Vietnamese | /p/ → /b/ · /θ/ → /t/ · /ð/ → /z/, /d/ · /ʃ/ → /s/ · final consonants dropped | pizza → *bizza*, think → *tink* |
| Spanish | /v/ → /b/ · /ʃ/ → /tʃ/ · /ɪ/ → /iː/ · /s/+C → /es/+C | very → *bery*, ship → *sheep*, school → *eschool* |
| Mandarin | /θ/ → /s/ · /v/ → /w/ · /r/ ↔ /l/ · /ɪ/ → /iː/ | three → *sree*, very → *wery* |
| Japanese | /r/ ↔ /l/ · /θ/ → /s/ · /v/ → /b/ | rice → *lice*, light → *right* |
| Hindi | /w/ ↔ /v/ · /θ/ → /t̪/ · /ð/ → /d̪/ | west → *vest*, the → *de* |

Each target sound also has a **tip library** entry:
- articulation tip (tongue/lips/teeth/voicing),
- a contrast line per substitute ("/z/ buzzes behind the teeth; for /ð/ the tongue peeks out"),
- a mouth diagram,
- minimal pairs (zis ↔ this, bizza ↔ pizza, vest ↔ west).

The map is seeded from contrastive-phonology literature and refined with real data: every attempt logs `(L1, target, detected)` so we can find substitutions we didn't anticipate.

---

## 4. Data model

```mermaid
erDiagram
  USER ||--o{ ATTEMPT : makes
  USER }o--|| LANGUAGE : "native L1"
  LANGUAGE ||--o{ ERROR_PATTERN : has
  PHONEME ||--o{ ERROR_PATTERN : "target"
  PHONEME ||--o{ TIP : has
  EXERCISE ||--o{ EXERCISE_PHONEME : contains
  PHONEME ||--o{ EXERCISE_PHONEME : ""
  EXERCISE ||--o{ ATTEMPT : ""
  ATTEMPT ||--o{ PHONEME_SCORE : ""
  USER ||--o{ SOUND_MASTERY : ""

  USER { uuid id; string l1; string level; bool keep_audio }
  LANGUAGE { string code; string name }
  PHONEME { string ipa; string arpabet; string name }
  ERROR_PATTERN { string l1; string target_ipa; string substitute_ipa; float prevalence }
  TIP { string ipa; string substitute_ipa; text tip; string mouth_svg }
  EXERCISE { uuid id; string text; string kind; int difficulty }
  EXERCISE_PHONEME { uuid exercise_id; int position; string ipa; int word_index }
  ATTEMPT { uuid id; uuid user_id; uuid exercise_id; int score; string audio_url; timestamp at }
  PHONEME_SCORE { uuid attempt_id; int position; int score; string detected_ipa; string status }
  SOUND_MASTERY { uuid user_id; string ipa; float ease; int best; timestamp due }
```

---

## 5. API contract

`POST /v1/analyze` — `multipart/form-data`: `audio` (webm/opus or wav) + JSON `meta`.

```json
{
  "exercise_id": "ex_this",
  "target_text": "this",
  "l1": "ru",
  "attempt": 1
}
```

Response:

```json
{
  "score": 46,
  "heard_text": "zis",
  "phonemes": [
    { "ipa": "ð", "start_ms": 120, "end_ms": 260, "score": 22, "status": "wrong", "detected": "z", "known_pattern": true },
    { "ipa": "ɪ", "start_ms": 260, "end_ms": 380, "score": 88, "status": "ok" },
    { "ipa": "s", "start_ms": 380, "end_ms": 560, "score": 91, "status": "ok" }
  ],
  "focus": { "target": "ð", "substitute": "z", "word": "this" },
  "feedback": {
    "headline": "In \"this\", your /ð/ came out as /z/.",
    "tip": "Put the tip of your tongue lightly between your teeth and hum. You should feel a buzz on your tongue.",
    "contrast": "/z/ buzzes behind your teeth. For /ð/ the tongue has to peek out.",
    "drill": [["zis", "this"], ["dare", "there"]]
  },
  "next_exercise_id": "ex_mother"
}
```

### Feedback prompt (sketch)

```
System: You are a warm, concise pronunciation coach. Use only the tip library provided.
        Max 3 sentences. Focus on ONE sound. Never shame; on a repeat attempt, acknowledge progress.
User:   L1: Russian. Target: "this" /ðɪs/. Detected: /zɪs/ (ð→z, known pattern, score 22).
        Attempt 2, previous score 31. Tip library: {...}
```

---

## 6. Adaptive curriculum

- Start with the L1's highest-prevalence patterns.
- Each sound has a mastery record (spaced-repetition style: ease, due date, best score).
- Pick next exercise = most-due weak sound; progress word → word in sentence → free sentence.
- A sound is "mastered" after 3 attempts ≥ 85 on different days.
- If a substitution shows up that isn't in the L1 map, add the user-specific pattern to their profile.

---

## 7. Non-functional

- **Latency:** < 1.5 s from end of speech to feedback (model inference ~300 ms on GPU, LLM ~600 ms; stream the score first, tip second).
- **Privacy:** audio processed in memory and discarded by default; opt-in retention for improving models; GDPR export/delete.
- **Accuracy:** phoneme models are weaker on accented speech — fine-tune on L2 corpora (e.g. L2-ARCTIC, speechocean762). Report "close" instead of "wrong" when confidence is low, to avoid false negatives that frustrate learners.
- **Accent, not identity:** the goal is intelligibility, not erasing an accent. Only flag substitutions that change meaning or hurt clarity.
- **Cost:** cache TTS; LLM calls only on failed attempts; small model for routine tips.

---

## 8. Roadmap

| Phase | Scope |
|---|---|
| 1. Prototype (this repo) | Clickable mockup, real mic recording, simulated analysis, L1 error map, tip library |
| 2. Real scoring | Speech service with phoneme model + alignment + GOP (or Azure Pronunciation Assessment), `/analyze` endpoint, Claude feedback |
| 3. Learning product | Accounts, progress sync, adaptive curriculum, 150+ words, sentences |
| 4. Prosody | Word stress, intonation contours, connected speech; mobile apps |
