# ML analysis: score calibration

Goal: replace the guessed thresholds in `backend/scoring.py` (for example `CLOSE_SCORE = 0.25`)
with values chosen so our ok / close / wrong labels agree with human teachers.

## Data

[speechocean762](https://huggingface.co/datasets/mispeech/speechocean762) (Apache 2.0): 5,000
English sentences read by non-native speakers, every sound scored 0–2 by teachers
(2 = correct, 1 = accented, 0 = wrong or missing).

- Most speakers are Mandarin L1, and many are children. The patterns should carry over to
  Spanish speakers, but the exact thresholds may not. Check later against L2-ARCTIC's Spanish speakers.
- The dataset's stress digits are almost all `0`, so stress comes from CMUdict instead.
- Download into `datasets/speechocean762/` (gitignored). Never commit the dataset.

## Steps

1. **Extract** (`extract_phones.py`): run the backend's model on each recording and write one row
   per expected sound to `out/phones_train.csv`: the model's confidence and alignment status, the
   teachers' score, and context features (stress, function word, vowel, position in word).
   It can be stopped and resumed.
2. **Calibrate** (`calibration.ipynb`): choose thresholds and report how well they agree with the teachers.
   - Baseline: one global confidence threshold.
   - Context-aware: the same with stress, function word and vowel/consonant as features, to show
     that context improves agreement (for example "this" said as "thes" is fine, "text" as "tixt" is not).
3. **Hand off**: give Juan the new numbers for `backend/scoring.py`.

## Setup (Windows)

```bash
cd ml
python -m venv .venv
.venv/Scripts/python -m pip install -r analysis/requirements.txt
```

Needs espeak-ng installed (the model's tokenizer loads it).

## Run

From the repo root:

```bash
ml/.venv/Scripts/python ml/analysis/extract_phones.py --limit 20     # quick trial
ml/.venv/Scripts/python ml/analysis/extract_phones.py                # full train split (resumable)
ml/.venv/Scripts/jupyter lab ml/analysis/calibration.ipynb
```

Until PR #2 (the real backend) is merged, its code lives in a separate worktree at
`../backend-pr2`. The script looks there first and then in `backend/`; override with `--backend-dir`.

`out/` is gitignored, so regenerate results rather than committing them.
