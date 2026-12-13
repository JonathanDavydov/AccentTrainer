# AccentTrainer — project context

AccentTrainer is a Duolingo-style pronunciation coach for non-native English speakers. A user says a word or sentence into the mic. The app finds which **individual sounds (phonemes)** went wrong, shows what each one turned into, and gives a tip suited to the user's first language (L1). Example: a Spanish speaker says "this ship" as "dis chip". The app flags /ð/ → /d/ and /ʃ/ → /tʃ/, and gives a tip for each.

**Focus: Spanish speakers first.** All lessons, tips, data analysis and evaluation target Spanish L1 speakers until that experience is solid. The other L1s in L2-ARCTIC (Arabic, Mandarin, Hindi, Korean, Vietnamese) may come later.

It is a CUNY Tech Prep data science project built by two people. Both of them do ML work:

| Area | Owner | Folder |
|---|---|---|
| Frontend website (Next.js) | Teammate | `frontend/` |
| **ML: data & evaluation track** (L2-ARCTIC analysis, Spanish error map, score calibration) | Teammate | `ml/analysis/` |
| **ML: modeling track** (run, fine-tune and export the speech model; alignment; scoring pipeline) | Juan | `ml/` (everything except `ml/analysis/`) |
| Backend API | Juan | `backend/` |

The frontend and the backend depend only on the **API contract** below. The frontend never needs to know how the model works.

### ML: data & evaluation track (teammate)

1. **L2-ARCTIC exploration (Spanish speakers).** L2-ARCTIC has 4 Spanish L1 speakers: ERMS, MBMPS, NJS and EBVS. Parse their annotation files (TextGrid). Each annotated phone is labeled `correct phone, perceived phone, error type`. Count errors per phoneme and per error type (substitution, deletion, insertion). Compare with the other L1s to show what is specific to Spanish.
2. **Spanish error map.** Build a confusion matrix of expected vs. perceived phonemes. The most common errors become the app's `tip_id`s and decide lesson order. Output: `ml/analysis/error_map.json` (L1 → list of `{expected, heard, frequency, tip_id}`).
3. **Score calibration.** Use speechocean762 (on Hugging Face), which has human pronunciation scores per phoneme. Choose the score thresholds that separate `ok` / `close` / `wrong` so our labels agree with human raters, and report the correlation.
4. **Evaluation report.** Compare the base model to the fine-tuned one on Spanish speakers: phoneme error rate, plus precision, recall and F1 for detecting mispronunciations. Make charts for the final presentation.

Notes: L2-ARCTIC labels use ARPAbet (`DH`, `IH`), while the model uses IPA (`ð`, `ɪ`). Use the shared ARPAbet→IPA mapping in `ml/phonemes.py`. Use notebooks or scripts in `ml/analysis/`, and never commit the dataset itself (`data/` and `datasets/` are gitignored).

## How the AI works (short version)

1. The target text is converted to the phonemes we *expect* (espeak IPA, e.g. "this" → `ð ɪ s`).
2. A speech model (`facebook/wav2vec2-xlsr-53-espeak-cv-ft`, later fine-tuned on L2-ARCTIC) outputs the phonemes it actually *heard*.
3. The two sequences are aligned, so each expected sound is marked ok, close, wrong, missing or extra.
4. Each error, together with the user's L1, maps to a `tip_id` that the frontend turns into a tip, a mouth diagram and minimal-pair drills.

## Repo layout

```
frontend/  Next.js website (App Router, TypeScript, Tailwind). Typed API client: frontend/src/lib/api.ts.
backend/   FastAPI server. POST /analyze runs the real model pipeline.
ml/        Model experiments, training and evaluation (Python).
contract/  analyze.example.json is an example API response (also the backend's mock response).
```

`docs/`, `data/`, `datasets/`, `models/` and audio files are gitignored and are not in the repo.

## API contract

```
POST {API_URL}/analyze
Content-Type: multipart/form-data
  audio        file    the recording (whatever MediaRecorder produces, e.g. audio/webm, is fine)
  target_text  string  the sentence the user was asked to say
  l1           string  "spanish" for now (the backend also accepts arabic | mandarin | hindi | korean | vietnamese)
```

Response (see `contract/analyze.example.json` for a full example):

```ts
type PhonemeStatus = "ok" | "close" | "wrong" | "missing" | "extra";

interface PhonemeResult {
  expected: string | null;  // IPA symbol we wanted; null when status is "extra"
  heard: string | null;     // IPA symbol we heard; null when status is "missing"
  status: PhonemeStatus;
  score: number | null;     // 0–1 confidence the sound was right
  word_index: number;       // which word in target_text it belongs to
  tip_id: string | null;    // key for tip text, diagram and drills; null when ok
}

interface AnalyzeResponse {
  target_text: string;
  l1: string;
  words: { text: string; score: number }[];  // per-word score, 0–1
  phonemes: PhonemeResult[];
  overall: number;                            // 0–1
}
```

Other endpoint: `GET /health` returns `{ "status": "ok", "mock": true|false }`.

**Changing the contract:** both people must agree first. Then update this file, `contract/analyze.example.json`, `frontend/src/lib/api.ts` and `backend/main.py` in the same commit.

**tip_ids** (part of the contract; the frontend keeps the text for each in `frontend/src/lib/tips.ts`): `th_voiced`, `th_voiceless`, `short_i`, `sh_vs_ch`, `v_vs_b`, `z_vs_s`, `j_vs_y`, `s_cluster_e`. The backend maps them in `backend/scoring.py`. A new tip_id needs both sides.

## Running the backend locally

Needs ffmpeg and espeak-ng (`brew install ffmpeg espeak-ng`).

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn main:app --reload --port 8000
python -m pytest tests            # unit tests (no model needed)
```

The API runs at `http://localhost:8000` (interactive docs at `/docs`). CORS already allows `http://localhost:3000`. The first start downloads the model (~1.2 GB) to `~/.cache/huggingface/`; after that it loads from disk.

`/analyze` runs the real model by default. `ACCENT_MOCK=1 uvicorn main:app` skips loading the model and returns `contract/analyze.example.json` for every request.

Backend files: `main.py` (API, validation), `analyzer.py` (ffmpeg → model → expected phonemes → align), `align.py` (weighted edit distance), `gop.py` (forced-alignment re-check of flagged sounds), `scoring.py` (statuses, close vs. wrong, scores, tip_ids; cut-offs calibrated on speechocean762).

## Frontend

Stack: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4. The app is created and the boilerplate removed. Run it with:

```bash
cd frontend && npm install && npm run dev   # http://localhost:3000
```

This Next.js version is newer than most training data. Read the docs in `frontend/node_modules/next/dist/docs/` before writing code.

The website uses the real backend by default. `NEXT_PUBLIC_USE_MOCK_ANALYZE=true` in `frontend/.env.local` fakes results for UI work without the backend.

Guidelines:
- Call the backend through `analyze()` in `frontend/src/lib/api.ts`, which already has the contract types. The base URL comes from `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).
- Record audio with `navigator.mediaDevices.getUserMedia` + `MediaRecorder` and send the blob as-is. The backend handles format conversion.
- Microphone access needs HTTPS or localhost.
- Course content lives in `frontend/src/lib/course.ts`: 7 units (one per sound: th, short i, sh, v, z, j, s-clusters), each with 5 lessons (Meet the sound, Words, Pairs, Sentences, Unit review) built from intro, listen ("which word do you hear?") and say exercises. L1 is Spanish, so there's no picker.
- In say texts, `[brackets]` mark the letters of the unit's sound (`mo[th]er`). Each bracket must match one target sound in the backend's espeak output for that word; re-check all texts against the backend tokenizer after editing content.
- Every sound in a say text gets its own underline, using the letter splits in `frontend/src/lib/soundSplits.ts` ("three" → th|r|ee). After editing content, run `node scripts/sound-splits.mjs` from `frontend/` with the backend running: it checks every bracket against the backend's expected sounds and regenerates that file.
- Grading is per unit sound, not overall score (`frontend/src/lib/judge.ts`): slips on other sounds are ignored, and in the short-i unit "close" counts as a miss.
- Progress, XP and streaks are saved in localStorage (`frontend/src/lib/progress.ts`) until there are accounts.
- Result colors: ok = green, close = yellow, wrong / missing / extra = red. Learners never see IPA (`soundNames.ts` turns symbols into letters).
- Store tip text, diagrams and drills on the frontend, keyed by `tip_id`. The backend only sends the id.
- Do not modify `backend/` or the modeling code in `ml/` without checking with Juan.

## Conventions

- Branch off `main` and open PRs; don't push directly to `main`.
- Never commit audio, datasets, model weights or `.env` files (already in `.gitignore`).
