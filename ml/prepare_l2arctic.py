"""Turn L2-ARCTIC's hand-annotated recordings into a training set of (audio, phones actually said).

Correctly said words use espeak's phones for the word (what the backend expects); words with
annotated mistakes use what the annotators heard. Output: 16 kHz FLAC files and manifest.jsonl.

Usage: python ml/prepare_l2arctic.py [--src datasets/l2arctic] [--out datasets/l2arctic_prepared]
"""

import argparse
import json
import random
import re
import sys
from collections import Counter
from pathlib import Path

import librosa
import soundfile as sf
from transformers import AutoProcessor

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "backend"))
sys.path.insert(0, str(REPO / "ml"))

from align import align  # noqa: E402
from phonemes import ARPABET_TO_IPA, arpabet_to_ipa, split_stress  # noqa: E402

MODEL_ID = "facebook/wav2vec2-xlsr-53-espeak-cv-ft"
L1 = {
    "arabic": ["ABA", "SKA", "YBAA", "ZHAA"],
    "mandarin": ["BWC", "LXC", "NCC", "TXHC"],
    "hindi": ["ASI", "RRBI", "SVBI", "TNI"],
    "korean": ["HJK", "HKK", "YDCK", "YKWK"],
    "spanish": ["EBVS", "ERMS", "MBMPS", "NJS"],
    "vietnamese": ["HQTV", "PNV", "THV", "TLV"],
}
TEST_SPEAKERS = {"ERMS", "NJS"}  # Spanish speakers kept out of training, for the evaluation
VAL_SHARE = 0.05
SILENCE = {"", "sil", "sp", "spn", "SIL"}
IPA_FIX = {"g": "ɡ", "dz": "d", "ɦ": "h"}
DIACRITICS = re.compile("[ʰʲʷ̪̥̃˞ⁿ̆*]")


class Skip(Exception):
    pass


def read_tiers(path: Path) -> dict[str, list[tuple[float, float, str]]]:
    tiers, name, cur = {}, None, None
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if line.startswith("name ="):
            name = line.split("=", 1)[1].strip().strip('"')
            tiers[name] = []
        elif line.startswith("xmin =") and name:
            cur = [float(line.split("=")[1]), None, None]
        elif line.startswith("xmax =") and cur:
            cur[1] = float(line.split("=")[1])
        elif line.startswith("text =") and cur:
            cur[2] = line.split("=", 1)[1].strip().strip('"')
            tiers[name].append(tuple(cur))
            cur = None
    return tiers


def fix_mojibake(s: str) -> str:
    try:
        return s.encode("latin-1").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return s


def to_model_phones(label: str, canonical: str | None, vocab: dict) -> list[str]:
    """One perceived label (ARPAbet or IPA, maybe with a distortion mark) -> model vocab tokens."""
    label = label.strip().replace("*", "").rstrip(")").strip()
    if label.upper() == "AX":
        return ["ə"]
    m = re.fullmatch(r"([A-Za-z]+)([012])?", label)
    if m and m.group(1).upper() in ARPABET_TO_IPA.keys() | {"AH", "ER"} and (label.isupper() or m.group(2) or label not in vocab):
        stress = None
        if m.group(2) is None and canonical:
            try:
                stress = split_stress(canonical)[1]
            except ValueError:
                pass
        return [arpabet_to_ipa(m.group(1).upper(), stress)]
    s = DIACRITICS.sub("", fix_mojibake(label)).replace("͡", "").replace(":", "ː")
    s = IPA_FIX.get(s, s)
    out, i = [], 0
    while i < len(s):
        for j in range(len(s), i, -1):
            piece = IPA_FIX.get(s[i:j], s[i:j])
            if piece in vocab:
                out.append(piece)
                i = j
                break
        else:
            raise Skip(f"label {label!r}")
    return out


def utterance_phones(tg: Path, tokenizer, vocab: dict, espeak_cache: dict) -> tuple[str, list[str]]:
    tiers = read_tiers(tg)
    words = [w for w in tiers.get("words", []) if w[2] not in SILENCE]
    phones = tiers.get("phones", [])
    if not words or not phones:
        raise Skip("no tiers")

    per_word: list[list[tuple[str, str]]] = [[] for _ in words]  # (canonical, annotation)
    for start, end, text in phones:
        mid = (start + end) / 2
        wi = next((i for i, (ws, we, _) in enumerate(words) if ws <= mid <= we), None)
        if wi is None:
            if "," not in text:
                continue
            wi = next((i for i, (ws, _, _) in enumerate(words) if ws >= mid), len(words) - 1)
        per_word[wi].append((text.split(",")[0].strip(), text))

    target = []
    for (_, _, word), items in zip(words, per_word):
        w = word.lower()
        if w not in espeak_cache:
            espeak_cache[w] = [p for p in tokenizer.phonemize(w).split() if p != "|"]
        espeak = espeak_cache[w]
        if not any("," in text for _, text in items):
            target += espeak
            continue

        canon = []
        for cpl, _ in items:
            try:
                canon.append(arpabet_to_ipa(cpl) if cpl not in SILENCE else None)
            except ValueError:
                raise Skip(f"canonical {cpl!r}") from None
        idx = [i for i, c in enumerate(canon) if c]
        mapped: dict[int, str] = {}
        for op in align([canon[i] for i in idx], espeak):
            if op["e_idx"] is not None and op["h_idx"] is not None:
                mapped[idx[op["e_idx"]]] = op["heard"]

        for i, (cpl, text) in enumerate(items):
            if "," not in text:
                if i in mapped:
                    target.append(mapped[i])
                continue
            parts = [p.strip() for p in text.split(",")]
            if len(parts) != 3:
                raise Skip(f"annotation {text!r}")
            _, ppl, kind = parts
            kind = kind.strip().lower()
            if kind.startswith("d") or ppl.lower() in SILENCE:
                continue
            if "err" in ppl.lower():
                raise Skip("err")
            target += to_model_phones(ppl, None if cpl in SILENCE else cpl, vocab)
    return " ".join(w for _, _, w in words), target


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--src", type=Path, default=REPO / "datasets" / "l2arctic")
    ap.add_argument("--out", type=Path, default=REPO / "datasets" / "l2arctic_prepared")
    args = ap.parse_args()

    tokenizer = AutoProcessor.from_pretrained(MODEL_ID).tokenizer
    vocab = tokenizer.get_vocab()
    (args.out / "audio").mkdir(parents=True, exist_ok=True)
    rng = random.Random(0)
    rows, skipped, cache = [], Counter(), {}

    for l1, speakers in L1.items():
        for spk in speakers:
            for tg in sorted((args.src / spk / "annotation").glob("*.TextGrid")):
                wav = args.src / spk / "wav" / f"{tg.stem}.wav"
                if not wav.exists():
                    skipped["no audio"] += 1
                    continue
                try:
                    text, phones = utterance_phones(tg, tokenizer, vocab, cache)
                except Skip as e:
                    skipped[str(e).split(" ")[0]] += 1
                    continue
                out = args.out / "audio" / f"{spk}_{tg.stem}.flac"
                if not out.exists():
                    audio, _ = librosa.load(wav, sr=16_000, mono=True)
                    sf.write(out, audio, 16_000)
                split = "test" if spk in TEST_SPEAKERS else ("val" if rng.random() < VAL_SHARE else "train")
                rows.append({"audio": f"audio/{out.name}", "speaker": spk, "l1": l1, "split": split,
                             "text": text, "phones": " ".join(phones)})
            print(f"{spk}: {sum(r['speaker'] == spk for r in rows)} utterances", flush=True)

    with (args.out / "manifest.jsonl").open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"\n{len(rows)} utterances -> {args.out / 'manifest.jsonl'}")
    print("by split:", dict(Counter(r["split"] for r in rows)))
    print("skipped:", dict(skipped))


if __name__ == "__main__":
    main()
