# Score calibration

Replace the guessed thresholds in `backend/scoring.py` with values that agree with human teachers.

**Data:** [speechocean762](https://huggingface.co/datasets/mispeech/speechocean762): 5,000 sentences by non-native speakers, every sound scored 0–2 by teachers. Mostly Mandarin speakers, so check the results against L2-ARCTIC's Spanish speakers later. Download to `datasets/speechocean762/` (gitignored).

## Steps

1. `extract_phones.py`: run the backend's model on each recording, one row per sound with the teachers' score (resumable).
2. `calibration.ipynb`: search thresholds, find sounds the model just writes differently, test context features.
3. `balanced_eval.py`: tune on the train half, test on balanced samples of the test half.
4. Hand the numbers to Juan for `backend/scoring.py`.

`LESSON_MISTAKES` in `balanced_eval.py` lists Spanish-speaker mistakes that are never forgiven, even if these teachers rated them correct.

## Run (from the repo root)

```bash
python -m venv ml/.venv
# macOS: source ml/.venv/bin/activate   Windows: ml\.venv\Scripts\activate
pip install -r ml/analysis/requirements.txt

python ml/analysis/extract_phones.py --limit 20
python ml/analysis/extract_phones.py
python ml/analysis/extract_phones.py --parquet datasets/speechocean762/test.parquet --out ml/analysis/out/phones_test.csv
jupyter lab ml/analysis/calibration.ipynb
python ml/analysis/balanced_eval.py
```

Needs espeak-ng. Outputs go to `ml/analysis/out/` (gitignored).
