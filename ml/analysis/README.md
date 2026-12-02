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
3. **Fair test** (`balanced_eval.py`): about 96% of the teachers' scores are "correct", so "always
   green" already agrees 96% of the time and raw agreement is meaningless. This script tunes on the
   train half and tests on the test half (different speakers), on balanced samples (1/3 correct,
   accented, wrong; and 50/50). It reports only numbers "always green" can't game: share of each
   kind graded right, mistakes caught, correct sounds wrongly flagged, balanced accuracy, kappa.
   It includes the **word check**: if 60% or more of a word's sounds are off, every sound in that
   word is graded by the strict backend rules (no spelling list, no forgiving).

   **Spelling list** (`spelling_list.csv`): pairs "should be X, model heard Y" that are graded
   green. For the "perfect" level only the 24 true spelling differences are kept (same sound,
   written differently by the model, e.g. "ee" vs "short ee", the quick d in "water"). The 98
   removed pairs are real sound changes ("l" heard as "r", "k" heard as "g").

   > **Note for the "understandable" level:** the removed pairs are saved on purpose. Many of them
   > are still easy to understand, especially in context ("college" said as "corrage", "create"
   > said as "greate"). They are candidates to forgive in the understood check, as long as the word
   > doesn't turn into a different word.
4. **Listen** (`export_missed.py`): builds `out/missed/index.html`, a page to listen to real
   mistakes (teacher: wrong) that our grading still marked green, and why.
5. **Hand off**: give Juan the new numbers for `backend/scoring.py`.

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
ml/.venv/Scripts/python ml/analysis/extract_phones.py --parquet datasets/speechocean762/test.parquet --out ml/analysis/out/phones_test.csv
ml/.venv/Scripts/python ml/analysis/balanced_eval.py                 # fair test, both halves
ml/.venv/Scripts/python ml/analysis/export_missed.py                 # listening page
```

Until PR #2 (the real backend) is merged, its code lives in a separate worktree at
`../backend-pr2`. The script looks there first and then in `backend/`; override with `--backend-dir`.

`out/` is gitignored, so regenerate results rather than committing them.
