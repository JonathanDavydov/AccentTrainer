"""Record yourself (or load a clip) and see exactly what the backend's model makes of it.

Prints each expected sound with what the model heard, the label the backend would give
(ok / close / wrong / missing / extra) and its confidence. Use it to collect cases where
you think the result is wrong: pass --should-pass and the clip is logged to my_cases.csv
so calibration can be checked against your own judgement later.

Usage (from the repo root):
    ml/.venv/Scripts/python ml/analysis/try_recording.py --list-mics
    ml/.venv/Scripts/python ml/analysis/try_recording.py "text" --record 3 --mic "Microphone (G06-BT)"
    ml/.venv/Scripts/python ml/analysis/try_recording.py "text" --file some.wav
    ml/.venv/Scripts/python ml/analysis/try_recording.py "text" --record 3 --should-pass

Recordings go to ml/analysis/my_recordings/ (audio is gitignored; my_cases.csv is not).
"""

import argparse
import csv
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
REC_DIR = HERE / "my_recordings"
CASES = HERE / "my_cases.csv"
BACKEND_CANDIDATES = [REPO.parent / "backend-pr2" / "backend", REPO / "backend"]
SAMPLE_RATE = 16_000

_ESPEAK_WIN = Path(r"C:\Program Files\eSpeak NG\libespeak-ng.dll")
if _ESPEAK_WIN.exists():
    os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", str(_ESPEAK_WIN))

COLOR = {"ok": "\033[32m", "close": "\033[33m", "wrong": "\033[31m", "missing": "\033[31m", "extra": "\033[31m"}
RESET = "\033[0m"


def find_ffmpeg() -> str:
    found = shutil.which("ffmpeg")
    if found:
        return found
    winget = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet" / "Packages"
    for exe in winget.glob("Gyan.FFmpeg*/*/bin/ffmpeg.exe"):
        return str(exe)
    raise SystemExit("ffmpeg not found. Install it (winget install Gyan.FFmpeg) and open a new terminal.")


def list_mics(ffmpeg: str) -> list[str]:
    proc = subprocess.run([ffmpeg, "-hide_banner", "-list_devices", "true", "-f", "dshow", "-i", "dummy"],
                          capture_output=True, text=True, encoding="utf-8", errors="replace")
    return re.findall(r'"([^"]+)" \(audio\)', proc.stderr)


def default_mic(mics: list[str]) -> str:
    skip = ("voicemeeter", "cable", "steam")
    real = [m for m in mics if not any(s in m.lower() for s in skip)]
    if not real:
        raise SystemExit("No microphone found. Run with --list-mics and pass one with --mic.")
    return real[0]


def record(ffmpeg: str, mic: str, seconds: float, out: Path) -> None:
    for n in (3, 2, 1):
        print(f"  recording in {n}...", end="\r", flush=True)
        time.sleep(0.6)
    print(f"  ● RECORDING {seconds:g}s from {mic}: speak now      ", flush=True)
    proc = subprocess.run(
        [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-f", "dshow", "-i", f"audio={mic}",
         "-t", str(seconds), "-ac", "1", "-ar", str(SAMPLE_RATE), str(out)],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if proc.returncode != 0:
        raise SystemExit(f"Recording failed: {proc.stderr.strip()}")
    print("  done.")


def load(ffmpeg: str, path: Path):
    import numpy as np

    # Read the file by path (no temp file), so it works on Windows and with any format.
    proc = subprocess.run(
        [ffmpeg, "-hide_banner", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ac", "1",
         "-ar", str(SAMPLE_RATE), "pipe:1"],
        capture_output=True,
    )
    if proc.returncode != 0:
        raise SystemExit(f"Could not read {path}: {proc.stderr.decode(errors='replace').strip()}")
    return np.frombuffer(proc.stdout, dtype=np.float32)


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:40] or "clip"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("text", nargs="?", help="what you say, e.g. \"this ship\"")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--record", type=float, metavar="SECONDS", help="record from the microphone")
    src.add_argument("--file", type=Path, help="analyze an existing audio file")
    ap.add_argument("--mic", help="microphone name (see --list-mics)")
    ap.add_argument("--list-mics", action="store_true")
    ap.add_argument("--should-pass", action="store_true",
                    help="log this clip to my_cases.csv as one you think should pass")
    ap.add_argument("--note", default="", help="free-text note saved with --should-pass")
    ap.add_argument("--backend-dir", default=None)
    args = ap.parse_args()

    ffmpeg = find_ffmpeg()
    if args.list_mics:
        mics = list_mics(ffmpeg)
        print("\n".join(mics) or "no audio devices found")
        print(f"\ndefault: {default_mic(mics)}")
        return
    if not args.text or not (args.record or args.file):
        ap.error('give the text and either --record SECONDS or --file PATH, e.g. "this" --record 3')

    if args.record:
        REC_DIR.mkdir(parents=True, exist_ok=True)
        path = REC_DIR / f"{datetime.now():%Y%m%d_%H%M%S}_{slug(args.text)}.wav"
        record(ffmpeg, args.mic or default_mic(list_mics(ffmpeg)), args.record, path)
    else:
        path = args.file

    backend = next((Path(c) for c in ([args.backend_dir] if args.backend_dir else BACKEND_CANDIDATES)
                    if (Path(c) / "analyzer.py").exists()), None)
    if backend is None:
        raise SystemExit("Backend not found; pass --backend-dir (until PR #2 merges: ../backend-pr2/backend)")
    sys.path.insert(0, str(backend))
    print("  loading model...", flush=True)
    from align import align  # noqa: E402
    from analyzer import Analyzer  # noqa: E402
    from scoring import build_response  # noqa: E402

    analyzer = Analyzer()
    audio = load(ffmpeg, path)
    words, expected = analyzer.expected_phonemes(args.text)
    heard, spans, probs = analyzer.heard_phonemes(audio)
    ops = align([p for p, _ in expected], heard)
    for op in ops:  # same scoring steps as Analyzer.analyze
        if op["status"] == "missing":
            op["score"] = 0.0
        elif op["status"] == "extra":
            op["score"] = None
        else:
            op["score"] = analyzer.confidence(op["expected"], spans[op["h_idx"]], probs)
    result = build_response(args.text, "spanish", words, expected, ops)

    print(f"\n  \"{args.text}\"   overall {result['overall']:.2f}")
    print(f"  expected: {' '.join(p for p, _ in expected)}")
    print(f"  heard:    {' '.join(heard) or '(nothing)'}\n")
    for wi, w in enumerate(result["words"]):
        print(f"  {w['text']}  (score {w['score']:.2f})")
        for p in (p for p in result["phonemes"] if p["word_index"] == wi):
            label = f"{COLOR[p['status']]}{p['status']:<7}{RESET}"
            conf = "" if p["score"] is None else f"{p['score']:.2f}"
            tip = f"  tip: {p['tip_id']}" if p["tip_id"] else ""
            print(f"    /{p['expected'] or '-'}/ -> /{p['heard'] or '-'}/   {label} {conf:>5}{tip}")
    sys.path.insert(0, str(HERE))
    from understood import check  # noqa: E402

    print("\n  Understood? (would a listener still recognise the word)")
    for wi, w in enumerate(result["words"]):
        heard_w = [p["heard"] for p in result["phonemes"] if p["word_index"] == wi and p["heard"]]
        r = check(w["text"], heard_w)
        if r["understood"] is None:
            print(f"    {w['text']}: (not in the common-word list)")
        else:
            mark = f"{COLOR['ok']}✓ yes{RESET}" if r["understood"] else f"{COLOR['wrong']}✗ no{RESET}"
            print(f"    {w['text']}: {mark}  {r['reason']}")
    print(f"\n  audio: {path}")

    if args.should_pass:
        new = not CASES.exists()
        with CASES.open("a", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            if new:
                w.writerow(["file", "text", "expectation", "model_overall", "flagged_sounds", "note"])
            flagged = " ".join(f"{p['expected']}->{p['heard']}:{p['status']}"
                               for p in result["phonemes"] if p["status"] != "ok")
            w.writerow([path.name, args.text, "should_pass", result["overall"], flagged, args.note])
        print(f"  logged to {CASES.relative_to(REPO)}")


if __name__ == "__main__":
    main()
