import os
import re
import subprocess
import tempfile
from pathlib import Path

_ESPEAK = "/opt/homebrew/lib/libespeak-ng.dylib"
if Path(_ESPEAK).exists():
    os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", _ESPEAK)

import numpy as np  # noqa: E402
import torch  # noqa: E402
from transformers import AutoModelForCTC, AutoProcessor  # noqa: E402

from align import align  # noqa: E402
from gop import goodness  # noqa: E402
from scoring import build_response  # noqa: E402

MODEL_ID = os.getenv("ACCENT_MODEL", "facebook/wav2vec2-xlsr-53-espeak-cv-ft")
SAMPLE_RATE = 16_000
MAX_SECONDS = 15
MIN_SECONDS = 0.3
# Only real audio containers, read from the local file: blocks playlist/concat inputs that
# would make ffmpeg open other files or URLs.
ALLOWED_DEMUXERS = "matroska,webm,ogg,wav,mp3,mov,mp4,m4a,aac,flac"


class InputError(ValueError):
    pass


def decode_audio(data: bytes) -> np.ndarray:
    # delete=False + close before ffmpeg runs: Windows can't open a file another handle holds open.
    with tempfile.NamedTemporaryFile(suffix=".audio", delete=False) as f:
        f.write(data)
    try:
        proc = subprocess.run(
            ["ffmpeg", "-nostdin", "-loglevel", "error",
             "-protocol_whitelist", "file", "-format_whitelist", ALLOWED_DEMUXERS,
             "-i", f.name, "-t", str(MAX_SECONDS),
             "-f", "f32le", "-ac", "1", "-ar", str(SAMPLE_RATE), "pipe:1"],
            capture_output=True,
            timeout=30,
        )
    finally:
        os.unlink(f.name)
    if proc.returncode != 0:
        raise InputError("Could not read the audio file.")
    audio = np.frombuffer(proc.stdout, dtype=np.float32)
    if audio.size < SAMPLE_RATE * MIN_SECONDS:
        raise InputError("The recording is too short.")
    return audio


class Analyzer:
    def __init__(self, model_id: str = MODEL_ID):
        self.processor = AutoProcessor.from_pretrained(model_id)
        self.model = AutoModelForCTC.from_pretrained(model_id).eval()
        self.tokenizer = self.processor.tokenizer
        self.vocab = self.tokenizer.get_vocab()
        self.id_to_token = {i: t for t, i in self.vocab.items()}
        self.blank_id = self.tokenizer.pad_token_id
        self.skip_ids = {self.vocab[t] for t in ("<s>", "</s>", "<unk>", "|") if t in self.vocab}

    def expected_phonemes(self, text: str) -> tuple[list[str], list[tuple[str, int]]]:
        words = re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?", text)
        expected = []
        for wi, word in enumerate(words):
            phones = [p for p in self.tokenizer.phonemize(word).split() if p != "|"]
            expected.extend((p, wi) for p in phones)
        return words, expected

    def heard_phonemes(self, audio: np.ndarray) -> tuple[list[str], list[tuple[int, int]], np.ndarray]:
        inputs = self.processor(audio, sampling_rate=SAMPLE_RATE, return_tensors="pt")
        with torch.inference_mode():
            logits = self.model(inputs.input_values).logits[0]
        probs = logits.softmax(dim=-1).numpy()
        best = probs.argmax(axis=-1)

        tokens: list[str] = []
        spans: list[list[int]] = []
        prev = None
        for t, i in enumerate(best):
            i = int(i)
            if i == self.blank_id or i in self.skip_ids:
                prev = i
                continue
            if i == prev:
                spans[-1][1] = t + 1
            else:
                tokens.append(self.id_to_token[i])
                spans.append([t, t + 1])
            prev = i
        return tokens, [tuple(s) for s in spans], probs

    def confidence(self, phoneme: str, span: tuple[int, int], probs: np.ndarray) -> float | None:
        idx = self.vocab.get(phoneme)
        if idx is None:
            return None
        return float(probs[span[0]:span[1], idx].mean())

    def analyze(self, audio_bytes: bytes, target_text: str, l1: str) -> dict:
        words, expected = self.expected_phonemes(target_text)
        if not expected:
            raise InputError("target_text has no English words to check.")
        audio = decode_audio(audio_bytes)
        heard, spans, probs = self.heard_phonemes(audio)

        tokens = [self.vocab.get(p) for p, _ in expected]
        fa = goodness(np.log(probs + 1e-12), tokens, self.blank_id) if None not in tokens else [None] * len(tokens)

        ops = align([p for p, _ in expected], heard)
        for op in ops:
            if op["status"] == "extra":
                op["score"] = None
                continue
            op["fa_prob"], op["gop"] = fa[op["e_idx"]] or (None, None)
            if op["status"] == "missing":
                op["score"] = 0.0
            else:
                op["score"] = self.confidence(op["expected"], spans[op["h_idx"]], probs)

        return build_response(target_text, l1, words, expected, ops)
