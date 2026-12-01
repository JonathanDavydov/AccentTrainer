"""Build a page to listen to the words the understood check failed, and why.

Reads out/understood_words.csv (from `understood.py --evaluate`), saves each failing
recording as a .wav, and writes out/failures/index.html with a player per word.
speechocean762 has no per-word timings, so each clip is the whole sentence; the failed word
is highlighted.

Usage (from the repo root):
    ml/.venv/Scripts/python ml/analysis/understood.py --evaluate
    ml/.venv/Scripts/python ml/analysis/export_failures.py
"""

import argparse
import html
from pathlib import Path

import pandas as pd
import pyarrow.parquet as pq

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "ml" / "analysis" / "out"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--parquet", type=Path, default=REPO / "datasets" / "speechocean762" / "train.parquet")
    ap.add_argument("--limit", type=int, default=60)
    args = ap.parse_args()

    r = pd.read_csv(OUT / "understood_words.csv")
    fails = r[r.understood == False].copy()  # noqa: E712
    # Disagreements first: words teachers rated highly but we failed.
    fails = fails.sort_values(["teacher_accuracy", "utt_id"], ascending=[False, True]).head(args.limit)

    dest = OUT / "failures"
    dest.mkdir(parents=True, exist_ok=True)
    table = pq.ParquetFile(args.parquet)
    need = {int(u.split("_")[1]) for u in fails.utt_id}
    audio, idx = {}, -1
    for batch in table.iter_batches(batch_size=64, columns=["audio"]):
        for rec in batch.to_pylist():
            idx += 1
            if idx in need:
                audio[idx] = rec["audio"]["bytes"]
        if len(audio) == len(need):
            break

    rows = []
    for f in fails.itertuples():
        i = int(f.utt_id.split("_")[1])
        name = f"{f.utt_id}.wav"
        (dest / name).write_bytes(audio[i])
        words = f.sentence.split()
        sent = " ".join(f"<mark>{html.escape(w)}</mark>" if k == f.word_index else html.escape(w)
                        for k, w in enumerate(words))
        agree = "disagree" if f.teacher_accuracy >= 8 else "agree"
        rows.append(f"""<tr class="{agree}">
  <td><audio controls preload="none" src="{name}"></audio></td>
  <td class="sent">{sent}</td>
  <td><b>{html.escape(f.word.lower())}</b><br><span class="dim">{f.word_type} word</span></td>
  <td class="ipa">{html.escape(str(f.heard))}</td>
  <td>{html.escape(f.reason)}</td>
  <td class="num">{int(f.teacher_accuracy)}/10</td>
</tr>""")

    n_dis = int((fails.teacher_accuracy >= 8).sum())
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Understood check: failed words</title>
<style>
  :root {{ --bg:#fff; --fg:#1b1b1f; --dim:#6b6b76; --line:#e4e4ea; --mark:#ffe58a; --dis:#fff4f2; }}
  @media (prefers-color-scheme: dark) {{
    :root {{ --bg:#16161a; --fg:#ececf1; --dim:#9a9aa6; --line:#2c2c34; --mark:#6b5a12; --dis:#2a1d1b; }}
  }}
  body {{ background:var(--bg); color:var(--fg); font:15px/1.45 system-ui, sans-serif; margin:0; padding:24px 16px; }}
  h1 {{ font-size:20px; margin:0 0 4px; }}
  p {{ color:var(--dim); margin:0 0 16px; max-width:70ch; }}
  .wrap {{ overflow-x:auto; }}
  table {{ border-collapse:collapse; width:100%; min-width:820px; }}
  th, td {{ text-align:left; padding:8px 10px; border-bottom:1px solid var(--line); vertical-align:middle; }}
  th {{ font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:var(--dim); font-weight:600; }}
  tr.disagree {{ background:var(--dis); }}
  mark {{ background:var(--mark); color:inherit; padding:0 3px; border-radius:3px; }}
  .ipa {{ font-family:"Segoe UI", "Noto Sans", sans-serif; white-space:nowrap; }}
  .num {{ font-variant-numeric:tabular-nums; white-space:nowrap; }}
  .dim {{ color:var(--dim); font-size:12px; }}
  audio {{ width:220px; height:32px; }}
</style></head><body>
<h1>Words the understood check failed</h1>
<p>{len(fails)} failed words from the 100-recording trial. The <b>{n_dis}</b> shaded rows are words
teachers rated 8/10 or higher, where our check disagrees with them. Listen and decide who's right.
Each clip is the whole sentence, and the failed word is highlighted.</p>
<div class="wrap"><table>
<thead><tr><th>Listen</th><th>Sentence</th><th>Word</th><th>Model heard</th><th>Why it failed</th><th>Teachers</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody></table></div>
</body></html>"""
    (dest / "index.html").write_text(page, encoding="utf-8")
    print(f"{len(fails)} failed words ({n_dis} where teachers rated 8+) -> {dest / 'index.html'}")


if __name__ == "__main__":
    main()
