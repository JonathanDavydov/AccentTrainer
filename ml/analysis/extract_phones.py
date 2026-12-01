"""Run the backend's model on speechocean762 and save one row per expected sound.

Each row pairs what the model thinks (heard phone, alignment status, confidence) with
what human teachers scored (0-2) plus context features (stress, function word, position).
calibration.ipynb uses this table to choose the ok / close / wrong thresholds.

Usage (from the repo root):
    ml/.venv/Scripts/python ml/analysis/extract_phones.py --limit 20
    ml/.venv/Scripts/python ml/analysis/extract_phones.py                  # full split, resumable

Until PR #2 is merged the backend code lives in a separate worktree; point at it with
--backend-dir ../backend-pr2/backend (the default looks there first, then in backend/).
"""

import argparse
import csv
import io
import os
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "ml"))

# Windows: tell phonemizer where espeak-ng lives (the model's tokenizer loads it).
_ESPEAK_WIN = Path(r"C:\Program Files\eSpeak NG\libespeak-ng.dll")
if _ESPEAK_WIN.exists():
    os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", str(_ESPEAK_WIN))

import cmudict  # noqa: E402
import numpy as np  # noqa: E402
import pyarrow.parquet as pq  # noqa: E402
import soundfile as sf  # noqa: E402

from phonemes import arpabet_to_ipa, is_vowel, split_stress  # noqa: E402

DEFAULT_PARQUET = REPO / "datasets" / "speechocean762" / "train.parquet"
DEFAULT_OUT = REPO / "ml" / "analysis" / "out" / "phones_train.csv"
BACKEND_CANDIDATES = [REPO.parent / "backend-pr2" / "backend", REPO / "backend"]

# Short, usually unstressed words where native speakers reduce the vowel.
FUNCTION_WORDS = {
    "a", "an", "the", "this", "that", "these", "those", "is", "am", "are", "was", "were",
    "be", "been", "do", "does", "did", "have", "has", "had", "to", "of", "in", "on", "at",
    "for", "from", "by", "with", "as", "and", "or", "but", "if", "so", "it", "its", "i",
    "you", "he", "she", "we", "they", "me", "him", "her", "us", "them", "my", "your",
    "his", "our", "their", "can", "will", "would", "could", "should", "not", "there",
}

FIELDS = [
    "utt_id", "speaker", "age", "text", "word_index", "word", "is_function_word",
    "phone_index", "n_phones_in_word", "arpabet", "expected", "is_vowel", "stress",
    "heard", "status", "confidence", "fa_prob", "fa_gop", "fa_best_other",
    "human_score", "word_accuracy", "utt_accuracy",
]


def forced_align(log_probs: np.ndarray, tokens: list[int], blank: int) -> list[list[int]] | None:
    """CTC Viterbi forced alignment: which audio frames belong to each expected sound.

    Unlike the model's free guess (which can skip a sound entirely, e.g. the "w" in "we"),
    this forces every expected sound into the timeline, so each one gets a probability.
    Returns, per token, the list of frames assigned to it, or None if the audio is too short.
    """
    T, L = log_probs.shape[0], len(tokens)
    if L == 0:
        return []
    ext = [blank]
    for t in tokens:
        ext += [t, blank]
    S = len(ext)
    ext = np.array(ext)
    # A label may skip the blank before it unless it repeats the previous label.
    can_skip = np.zeros(S, dtype=bool)
    can_skip[2:] = (ext[2:] != blank) & (ext[2:] != ext[:-2])

    NEG = -1e30
    dp = np.full((T, S), NEG)
    back = np.zeros((T, S), dtype=np.int8)  # 0 = stay, 1 = from s-1, 2 = from s-2
    dp[0, 0] = log_probs[0, ext[0]]
    if S > 1:
        dp[0, 1] = log_probs[0, ext[1]]
    for t in range(1, T):
        prev = dp[t - 1]
        stay = prev
        step = np.concatenate(([NEG], prev[:-1]))
        skip = np.where(can_skip, np.concatenate(([NEG, NEG], prev[:-2])), NEG)
        choices = np.stack([stay, step, skip])
        back[t] = choices.argmax(axis=0)
        dp[t] = choices.max(axis=0) + log_probs[t, ext]
    # End in the last label or the final blank.
    end = S - 1 if S == 1 or dp[T - 1, S - 1] >= dp[T - 1, S - 2] else S - 2
    if dp[T - 1, end] <= NEG / 2:
        return None
    frames: list[list[int]] = [[] for _ in range(L)]
    s = end
    for t in range(T - 1, -1, -1):
        if s % 2 == 1:  # odd states are labels
            frames[s // 2].append(t)
        s -= int(back[t, s])
        if s < 0:
            return None
    return [sorted(f) for f in frames]


def goodness(log_probs: np.ndarray, frames: list[int], token: int, blank: int, id_to_token: dict):
    """Goodness of Pronunciation for one expected sound over its forced-aligned frames.

    fa_prob: average probability of the expected sound (0-1).
    fa_gop: average of log p(expected) - log p(best sound), 0 = the expected sound was the top
            choice, very negative = something else was clearly more likely.
    fa_best_other: the most likely *other* sound in those frames.
    """
    if not frames:
        return None, None, None
    lp = log_probs[frames]
    fa_prob = float(np.exp(lp[:, token]).mean())
    others = lp.copy()
    others[:, [token, blank]] = -np.inf
    best_other = id_to_token[int(others.max(axis=0).argmax())]
    no_blank = lp.copy()
    no_blank[:, blank] = -np.inf
    fa_gop = float((lp[:, token] - no_blank.max(axis=1)).mean())
    return round(fa_prob, 4), round(fa_gop, 3), best_other


def find_backend(arg: str | None) -> Path:
    candidates = [Path(arg)] if arg else BACKEND_CANDIDATES
    for c in candidates:
        if (c / "analyzer.py").exists():
            return c.resolve()
    raise SystemExit(
        "Could not find the backend's analyzer.py. Pass --backend-dir (until PR #2 is merged "
        "it is in ../backend-pr2/backend)."
    )


def word_stresses(word: str, phones: list[str], cmu: dict) -> list[int | None]:
    """Stress per phone from CMUdict (speechocean762's own stress digits are mostly 0).

    Returns None for every phone when the word isn't in CMUdict or no pronunciation has
    the same phones, so the notebook can treat stress as unknown rather than guess.
    """
    bases = [split_stress(p)[0] for p in phones]
    for pron in cmu.get(word.lower(), []):
        if [split_stress(p)[0] for p in pron] == bases:
            return [split_stress(p)[1] for p in pron]
    return [None] * len(phones)


def load_audio(cell: dict) -> np.ndarray:
    audio, sr = sf.read(io.BytesIO(cell["bytes"]), dtype="float32")
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    if sr != 16_000:
        raise ValueError(f"Expected 16 kHz audio, got {sr}")
    return audio


def done_ids(out: Path) -> set[str]:
    if not out.exists():
        return set()
    with out.open(encoding="utf-8", newline="") as f:
        return {row["utt_id"] for row in csv.DictReader(f)}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--parquet", type=Path, default=DEFAULT_PARQUET)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--backend-dir", default=None)
    ap.add_argument("--limit", type=int, default=None, help="only process the first N utterances")
    args = ap.parse_args()

    backend = find_backend(args.backend_dir)
    sys.path.insert(0, str(backend))
    from align import align  # noqa: E402  (the backend's own aligner)
    from analyzer import Analyzer  # noqa: E402

    print(f"backend: {backend}")
    print("loading model ...", flush=True)
    analyzer = Analyzer()
    cmu = cmudict.dict()

    args.out.parent.mkdir(parents=True, exist_ok=True)
    skip = done_ids(args.out)
    new_file = not args.out.exists()
    table = pq.ParquetFile(args.parquet)

    processed, rows_written, unknown_vocab = 0, 0, set()
    started = time.time()
    with args.out.open("a", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        if new_file:
            writer.writeheader()

        utt_index = -1
        for batch in table.iter_batches(batch_size=16):
            for rec in batch.to_pylist():
                utt_index += 1
                if args.limit is not None and utt_index >= args.limit:
                    break
                utt_id = f"{rec['speaker']}_{utt_index:05d}"
                if utt_id in skip:
                    continue

                # Expected phones from the dataset's own transcription, in the model's IPA.
                expected = []
                for wi, w in enumerate(rec["words"]):
                    stresses = word_stresses(w["text"], w["phones"], cmu)
                    for pi, (ph, score) in enumerate(zip(w["phones"], w["phones-accuracy"])):
                        ipa = arpabet_to_ipa(ph, stresses[pi])
                        if ipa not in analyzer.vocab:
                            unknown_vocab.add(ipa)
                        expected.append({
                            "word_index": wi, "word": w["text"],
                            "is_function_word": int(w["text"].lower() in FUNCTION_WORDS),
                            "phone_index": pi, "n_phones_in_word": len(w["phones"]),
                            "arpabet": ph, "expected": ipa, "is_vowel": int(is_vowel(ph)),
                            "stress": "" if stresses[pi] is None else stresses[pi],
                            "human_score": score, "word_accuracy": w["accuracy"],
                        })

                heard, spans, probs = analyzer.heard_phonemes(load_audio(rec["audio"]))

                # Forced alignment: a probability for every expected sound, even dropped ones.
                log_probs = np.log(probs + 1e-12)
                tokens = [analyzer.vocab.get(e["expected"]) for e in expected]
                fa_frames = None
                if None not in tokens:
                    fa_frames = forced_align(log_probs, tokens, analyzer.blank_id)
                for i, e in enumerate(expected):
                    if fa_frames is None:
                        e["fa_prob"] = e["fa_gop"] = e["fa_best_other"] = ""
                    else:
                        p, g, b = goodness(log_probs, fa_frames[i], tokens[i], analyzer.blank_id,
                                           analyzer.id_to_token)
                        e["fa_prob"], e["fa_gop"], e["fa_best_other"] = (
                            "" if p is None else p, "" if g is None else g, b or "")

                ops = align([e["expected"] for e in expected], heard)
                for k, op in enumerate(ops):
                    if op["e_idx"] is None:
                        # Extra sound (e.g. the "e" in "eschool"). No teacher score, but the
                        # understood check needs it. It belongs to the next expected word.
                        nxt = next((o["e_idx"] for o in ops[k + 1:] if o["e_idx"] is not None), None)
                        prv = next((o["e_idx"] for o in reversed(ops[:k]) if o["e_idx"] is not None), None)
                        owner = expected[nxt if nxt is not None else prv]
                        writer.writerow({
                            "utt_id": utt_id, "speaker": rec["speaker"], "age": rec["age"],
                            "text": rec["text"], "word_index": owner["word_index"], "word": owner["word"],
                            "is_function_word": owner["is_function_word"],
                            "n_phones_in_word": owner["n_phones_in_word"],
                            "word_accuracy": owner["word_accuracy"], "heard": op["heard"],
                            "status": "extra", "utt_accuracy": rec["accuracy"],
                        })
                        rows_written += 1
                        continue
                    e = expected[op["e_idx"]]
                    if op["h_idx"] is None:
                        conf = 0.0
                    else:
                        conf = analyzer.confidence(e["expected"], spans[op["h_idx"]], probs)
                    writer.writerow({
                        "utt_id": utt_id, "speaker": rec["speaker"], "age": rec["age"],
                        "text": rec["text"], **e, "heard": op["heard"] or "",
                        "status": op["status"],
                        "confidence": "" if conf is None else round(conf, 4),
                        "utt_accuracy": rec["accuracy"],
                    })
                    rows_written += 1

                processed += 1
                if processed % 25 == 0:
                    f.flush()
                    rate = (time.time() - started) / processed
                    print(f"{processed} utterances, {rows_written} phones, {rate:.2f}s each", flush=True)
            else:
                continue
            break

    elapsed = time.time() - started
    print(f"done: {processed} new utterances, {rows_written} phone rows in {elapsed:.0f}s -> {args.out}")
    if unknown_vocab:
        print(f"warning: IPA symbols not in the model's vocabulary: {sorted(unknown_vocab)}")


if __name__ == "__main__":
    main()
