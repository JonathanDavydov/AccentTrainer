"""Fine-tune the phoneme model on the prepared L2-ARCTIC set (ml/prepare_l2arctic.py).

Runs on a CUDA GPU (Colab), Apple MPS or CPU. Saves the checkpoint with the lowest
validation phone error rate (PER) to --out, ready for ACCENT_MODEL=<out>.

Usage: python ml/finetune.py --data datasets/l2arctic_prepared --out models/xlsr-l2arctic
Smoke test: add --max-steps 3 --limit 16
"""

import argparse
import json
import math
import os
import random
import time
from pathlib import Path

os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
import torch  # noqa: E402
from transformers import AutoModelForCTC, AutoProcessor, get_linear_schedule_with_warmup  # noqa: E402

BASE_MODEL = "facebook/wav2vec2-xlsr-53-espeak-cv-ft"


def load_split(data: Path, split: str, vocab: dict, limit: int | None) -> list[dict]:
    rows = []
    with (data / "manifest.jsonl").open(encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            if r["split"] == split:
                r["labels"] = [vocab[p] for p in r["phones"].split()]
                rows.append(r)
    return rows[:limit] if limit else rows


def batches(rows: list[dict], size: int, shuffle: bool):
    rows = rows[:]
    if shuffle:
        random.shuffle(rows)
    for i in range(0, len(rows), size):
        yield rows[i:i + size]


def collate(batch: list[dict], data: Path, processor) -> dict:
    audio = [sf.read(data / r["audio"], dtype="float32")[0] for r in batch]
    inputs = processor.feature_extractor(audio, sampling_rate=16_000, padding=True, return_tensors="pt",
                                         return_attention_mask=True)
    width = max(len(r["labels"]) for r in batch)
    labels = torch.full((len(batch), width), -100, dtype=torch.long)
    for i, r in enumerate(batch):
        labels[i, :len(r["labels"])] = torch.tensor(r["labels"])
    return {"input_values": inputs.input_values, "attention_mask": inputs.attention_mask, "labels": labels}


def edit_distance(a: list, b: list) -> int:
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def greedy(ids: np.ndarray, blank: int, skip: set[int]) -> list[int]:
    out, prev = [], None
    for i in ids:
        if i != prev and i != blank and i not in skip:
            out.append(int(i))
        prev = i
    return out


@torch.no_grad()
def per(model, rows, data, processor, device, batch_size, skip) -> float:
    model.eval()
    errors = total = 0
    for batch in batches(rows, batch_size, shuffle=False):
        b = collate(batch, data, processor)
        logits = model(b["input_values"].to(device), attention_mask=b["attention_mask"].to(device)).logits
        for r, ids in zip(batch, logits.argmax(-1).cpu().numpy()):
            errors += edit_distance(greedy(ids, processor.tokenizer.pad_token_id, skip), r["labels"])
            total += len(r["labels"])
    model.train()
    return errors / max(total, 1)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--epochs", type=int, default=12)
    ap.add_argument("--batch-size", type=int, default=8)
    ap.add_argument("--lr", type=float, default=3e-5)
    ap.add_argument("--max-steps", type=int, default=None)
    ap.add_argument("--limit", type=int, default=None, help="use only the first N utterances per split")
    args = ap.parse_args()

    random.seed(0)
    torch.manual_seed(0)
    device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
    processor = AutoProcessor.from_pretrained(BASE_MODEL)
    vocab = processor.tokenizer.get_vocab()
    skip = {vocab[t] for t in ("<s>", "</s>", "<unk>", "|") if t in vocab}
    model = AutoModelForCTC.from_pretrained(BASE_MODEL, ctc_loss_reduction="mean", ctc_zero_infinity=True,
                                            layerdrop=0.05, mask_time_prob=0.05).to(device)
    model.freeze_feature_encoder()
    model.train()

    train = load_split(args.data, "train", vocab, args.limit)
    val = load_split(args.data, "val", vocab, args.limit)
    steps = args.max_steps or args.epochs * math.ceil(len(train) / args.batch_size)
    optim = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=args.lr, weight_decay=0.01)
    sched = get_linear_schedule_with_warmup(optim, int(0.1 * steps), steps)
    use_amp = device == "cuda"
    scaler = torch.amp.GradScaler("cuda", enabled=use_amp)
    print(f"device={device} train={len(train)} val={len(val)} steps={steps}", flush=True)

    best = per(model, val, args.data, processor, device, args.batch_size, skip)
    print(f"base model val PER {best:.3f}", flush=True)
    step, started = 0, time.time()
    while step < steps:
        for batch in batches(train, args.batch_size, shuffle=True):
            b = {k: v.to(device) for k, v in collate(batch, args.data, processor).items()}
            with torch.autocast("cuda", dtype=torch.float16, enabled=use_amp):
                loss = model(**b).loss
            scaler.scale(loss).backward()
            scaler.unscale_(optim)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(optim)
            scaler.update()
            optim.zero_grad()
            sched.step()
            step += 1
            if step % 50 == 0 or step == steps:
                print(f"step {step}/{steps} loss {loss.item():.3f} ({time.time() - started:.0f}s)", flush=True)
            if step >= steps:
                break
        score = per(model, val, args.data, processor, device, args.batch_size, skip)
        print(f"step {step}: val PER {score:.3f} (best {best:.3f})", flush=True)
        if score < best or args.max_steps:
            best = score
            model.save_pretrained(args.out)
            processor.save_pretrained(args.out)
            print(f"saved -> {args.out}", flush=True)


if __name__ == "__main__":
    main()
