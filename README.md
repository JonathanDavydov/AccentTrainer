# AccentTrainer

A pronunciation coach for Spanish speakers learning English. Say a word into the mic and it tells you which sound slipped ("we heard *d* instead of *th*") and how to fix it.

CUNY Tech Prep data science project.

## How it works

1. **Expected sounds:** espeak turns the target text into phonemes (`this` → `ð ɪ s`).
2. **Heard sounds:** a wav2vec2 model ([`facebook/wav2vec2-xlsr-53-espeak-cv-ft`](https://huggingface.co/facebook/wav2vec2-xlsr-53-espeak-cv-ft)) turns the recording into the phonemes actually said (`d ɪ s`).
3. **Compare:** a weighted edit distance lines the two up, and each sound is marked ok, close, wrong, missing or extra.
4. **Feedback:** the website grades only the sound the lesson teaches and shows a tip and practice pairs.

Next: fine-tune the model on [L2-ARCTIC](https://psi.engr.tamu.edu/l2-arctic-corpus/) (non-native speech labeled sound by sound) and calibrate the close/wrong thresholds against human ratings in speechocean762.

## Repo

| Path | What |
|---|---|
| `frontend/` | Next.js website: course map, lessons, profile |
| `backend/` | FastAPI server: `POST /analyze` runs the model |
| `ml/` | Model scripts, ARPAbet→IPA mapping, calibration analysis |
| `contract/` | Example `/analyze` response |
| `CLAUDE.md` | Project context for Claude Code: API contract, conventions |

## Run it

Needs Python 3.12+, Node 20+, and `brew install ffmpeg espeak-ng`.

**Backend** (first start downloads the ~1.2 GB model)
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn main:app --reload --port 8000
python -m pytest tests
```

**Frontend**
```bash
cd frontend
npm install
npm run dev   # http://localhost:3000
```

**ML**
```bash
cd ml
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python quickstart.py me.wav "this ship"          # what the model hears in a recording
python analysis/extract_phones.py --limit 20     # calibration, needs speechocean762
python analysis/balanced_eval.py
```

Datasets go in `datasets/` (gitignored): `datasets/l2arctic/`, `datasets/speechocean762/`.

## Working together

Branch off `main` and open a PR. Never commit audio, datasets, model weights or `.env` files.
