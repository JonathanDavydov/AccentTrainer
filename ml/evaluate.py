"""Compare models on the held-out Spanish speakers of the prepared L2-ARCTIC set.

PER: phone error rate against what the annotators heard.
Detection: for each expected sound (backend's espeak phones), is it a mistake? Truth comes from
the annotations, the prediction from the model's output; reports precision, recall and F1.

Usage: python ml/evaluate.py --data datasets/l2arctic_prepared facebook/wav2vec2-xlsr-53-espeak-cv-ft models/xlsr-l2arctic
"""

import argparse
import json
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "backend"))

import soundfile as sf  # noqa: E402

from align import align  # noqa: E402
from analyzer import Analyzer  # noqa: E402


def errors_at(expected: list[str], said: list[str]) -> list[bool]:
    flags = [False] * len(expected)
    for op in align(expected, said):
        if op["e_idx"] is not None and op["status"] != "ok":
            flags[op["e_idx"]] = True
    return flags


def distance(a: list[str], b: list[str]) -> int:
    return sum(op["status"] != "ok" for op in align(a, b))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data", type=Path, default=REPO / "datasets" / "l2arctic_prepared")
    ap.add_argument("models", nargs="+")
    args = ap.parse_args()

    rows = [json.loads(line) for line in (args.data / "manifest.jsonl").open(encoding="utf-8")]
    rows = [r for r in rows if r["split"] == "test"]

    for model_id in args.models:
        a = Analyzer(model_id)
        errs = total = tp = fp = fn = 0
        for r in rows:
            said = r["phones"].split()
            _, exp = a.expected_phonemes(r["text"])
            expected = [p for p, _ in exp]
            heard = a.heard_phonemes(sf.read(args.data / r["audio"], dtype="float32")[0])[0]
            errs += distance(said, heard)
            total += len(said)
            for t, p in zip(errors_at(expected, said), errors_at(expected, heard)):
                tp += t and p
                fp += p and not t
                fn += t and not p
        precision, recall = tp / max(tp + fp, 1), tp / max(tp + fn, 1)
        f1 = 2 * precision * recall / max(precision + recall, 1e-9)
        print(f"{model_id}\n  {len(rows)} utterances  PER {errs / total:.3f}  "
              f"mistake detection: precision {precision:.2f}  recall {recall:.2f}  F1 {f1:.2f}", flush=True)


if __name__ == "__main__":
    main()
