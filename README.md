# AccentTrainer

An AI pronunciation coach for non-native English speakers, built like Duolingo for your accent. Say a word or sentence into the mic. AccentTrainer finds the exact sound that went wrong, shows what it turned into, and gives a tip suited to your first language. We're starting with Spanish speakers.

- **this** comes out as "dis" → *"Put your tongue tip between your teeth and let it buzz."*
- **ship** comes out as "chip" → *"Don't stop the air. Keep it flowing like 'shhh' for a quiet room."*
- **school** comes out as "eschool" → *"Start straight on the /s/, with no vowel before it."*

CUNY Tech Prep data science project.

## How it works

1. The target sentence is converted to the phonemes we expect (IPA, e.g. "this" → `ð ɪ s`).
2. A wav2vec2 speech model outputs the phonemes it actually heard. We start from [`facebook/wav2vec2-xlsr-53-espeak-cv-ft`](https://huggingface.co/facebook/wav2vec2-xlsr-53-espeak-cv-ft) and fine-tune it on [L2-ARCTIC](https://psi.engr.tamu.edu/l2-arctic-corpus/), which contains non-native English speech labeled at the phoneme level.
3. The two sequences are aligned, so each sound is marked ok, close, wrong, missing or extra.
4. Each error maps to a tip, a mouth diagram and minimal-pair drills.

## Repo layout

| Path | What it is |
|---|---|
| [`frontend/`](frontend/) | Next.js website |
| [`backend/`](backend/) | FastAPI server: `POST /analyze` runs the speech model and returns per-sound feedback |
| [`ml/`](ml/) | Model experiments, fine-tuning and evaluation |
| [`contract/`](contract/) | Example API response shared by the frontend and backend |
| [`mockup/`](mockup/) | Original clickable HTML prototype, kept as a design reference only |
| [`CLAUDE.md`](CLAUDE.md) | Full project context: API contract, setup, conventions |

## Run it locally

**Backend** (needs `brew install ffmpeg espeak-ng`; first start downloads the ~1.2 GB model)
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn main:app --reload --port 8000   # docs at http://localhost:8000/docs
python -m pytest tests                  # unit tests
```

**Frontend**
```bash
cd frontend
npm install
npm run dev   # http://localhost:3000
```

**ML quickstart** (needs `brew install espeak-ng`)
```bash
cd ml
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
ffmpeg -f avfoundation -i ":0" -t 3 -ar 16000 -ac 1 this.wav   # record yourself saying "this"
python quickstart.py this.wav "this"
```
