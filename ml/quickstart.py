"""Day-one pronunciation check: expected phonemes vs. what the model heard.

Usage:
    python quickstart.py this.wav "this"

Record a clip on macOS (3 seconds, 16 kHz mono):
    ffmpeg -f avfoundation -i ":0" -t 3 -ar 16000 -ac 1 this.wav
"""

import argparse
import os
from pathlib import Path

# phonemizer can't always find Homebrew's espeak-ng on Apple Silicon.
_ESPEAK = "/opt/homebrew/lib/libespeak-ng.dylib"
if Path(_ESPEAK).exists():
    os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", _ESPEAK)

import librosa  # noqa: E402
import torch  # noqa: E402
from phonemizer import phonemize  # noqa: E402
from phonemizer.separator import Separator  # noqa: E402
from transformers import AutoModelForCTC, AutoProcessor  # noqa: E402

from align import align  # noqa: E402

MODEL_ID = "facebook/wav2vec2-xlsr-53-espeak-cv-ft"


def expected_phonemes(text: str) -> list[str]:
    out = phonemize(
        text,
        language="en-us",
        backend="espeak",
        separator=Separator(phone=" ", word=" ", syllable=""),
        strip=True,
        with_stress=False,
    )
    return out.split()


def heard_phonemes(path: str, processor, model) -> list[str]:
    audio, _ = librosa.load(path, sr=16000, mono=True)
    inputs = processor(audio, sampling_rate=16000, return_tensors="pt")
    with torch.inference_mode():
        logits = model(inputs.input_values).logits
    ids = logits.argmax(dim=-1)
    return processor.batch_decode(ids)[0].split()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio")
    ap.add_argument("text")
    args = ap.parse_args()

    processor = AutoProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForCTC.from_pretrained(MODEL_ID).eval()

    exp = expected_phonemes(args.text)
    heard = heard_phonemes(args.audio, processor, model)
    print("expected:", " ".join(exp))
    print("heard:   ", " ".join(heard))
    print()
    for op in align(exp, heard):
        mark = "✓" if op["status"] == "ok" else "✗"
        print(f"{mark} {op['expected'] or '-':>4} → {op['heard'] or '-':<4} {op['status']}")


if __name__ == "__main__":
    main()
