"""Build a page to listen to real mistakes our "perfect" grading let through as green.

Takes the test half, finds sounds the teachers rated WRONG but our best grader (balanced_eval.py,
"+ word check") marked green, saves each recording as a .wav, and writes
out/missed/index.html with a player per sound. speechocean762 has no per-word timings, so each
clip is the whole sentence; the word with the missed sound is highlighted.

Usage (from the repo root, after balanced_eval.py has been run once):
    ml/.venv/Scripts/python ml/analysis/export_missed.py
"""

import argparse
import html
from pathlib import Path

import pyarrow.parquet as pq

import balanced_eval as be

REPO = be.REPO
OUT = be.OUT

# Cut-offs tuned on the balanced train half (printed by balanced_eval.py).
BEST = {"gop_missing": 0.0, "gop_swap_ok": -1.0, "gop_swap_wrong": -5.0, "word_check": 0.6,
        "word_col": "word_bad_share_strict"}

# Plain-English names for sounds, so nobody has to read IPA.
SOUND = {
    "p": "p (pen)", "b": "b (bat)", "t": "t (top)", "d": "d (dog)", "k": "k (cat)", "ɡ": "g (go)",
    "f": "f (fan)", "v": "v (van)", "θ": "th (think)", "ð": "th (this)", "s": "s (sun)",
    "z": "z (zoo)", "ʃ": "sh (ship)", "ʒ": "s (measure)", "h": "h (hat)", "tʃ": "ch (chair)",
    "dʒ": "j (jet)", "m": "m (man)", "n": "n (no)", "ŋ": "ng (sing)", "l": "l (let)",
    "ɹ": "r (red)", "w": "w (we)", "j": "y (yes)", "iː": "ee (see)", "ɪ": "i (sit)",
    "eɪ": "ay (day)", "ɛ": "e (bed)", "æ": "a (cat)", "ɑː": "a (father)", "ɔː": "aw (saw)",
    "oʊ": "o (go)", "ʊ": "oo (book)", "uː": "oo (food)", "ʌ": "u (cup)", "ə": "soft uh (about)",
    "ɚ": "er (butter)", "ɜː": "er (her)", "aɪ": "i (my)", "aʊ": "ow (now)", "ɔɪ": "oy (boy)",
    # Non-English or in-between sounds the model sometimes writes.
    "i": "short ee", "e": "between e and ay", "o": "pure o (Spanish o)", "a": "a (Spanish a)",
    "ɐ": "soft uh", "ɾ": "quick d (water)", "ʔ": "catch (uh-oh)", "oː": "long pure o",
    "eː": "long pure ay", "ɒ": "o (British hot)", "ɔ": "short aw", "ɑ": "short a (father)",
    "u": "short oo", "ɯ": "oo without rounded lips", "ɨ": "between ee and oo", "x": "rough h (Bach)",
    "r": "rolled r", "ts": "ts (cats)", "dz": "ds (beds)", "ɛː": "long e",
}


def say(sym) -> str:
    if not isinstance(sym, str) or not sym:
        return "nothing"
    return SOUND.get(sym, sym)


def why_green(r, eq) -> str:
    if r.status == "ok":
        return "The model heard the right sound"
    if r.status == "missing":
        return "The model heard nothing, but the second check said the sound was there"
    if (r.expected, r.heard) in eq:
        return "On the spelling list (same sound, written differently)"
    return "The model heard a different sound, but the second check said the right one was there"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--parquet", type=Path, default=REPO / "datasets" / "speechocean762" / "test.parquet")
    ap.add_argument("--limit", type=int, default=100)
    args = ap.parse_args()

    train, test = be.load(OUT / "phones_train.csv"), be.load(OUT / "phones_test.csv")
    eq = be.learn_equivalents(train) & be.SPELLING_VARIANTS  # strict list: true spelling differences only
    test = be.add_word_check(test, eq, "word_bad_share_strict")
    test["ours"] = be.g_improved(test, eq, **BEST)
    test["backend"] = be.g_current(test)
    missed = test[(test.teacher == "wrong") & (test.ours == "correct")].copy()
    missed["why"] = [why_green(r, eq) for r in missed.itertuples()]
    counts = missed.why.value_counts()

    # Equal share per reason, clearest mistakes (lowest teacher score) first.
    per = max(1, args.limit // len(counts))
    show = (missed.sort_values(["human_score", "utt_id"])
            .groupby("why", sort=False).head(per)
            .sort_values(["why", "human_score", "utt_id"]))

    dest = OUT / "missed"
    dest.mkdir(parents=True, exist_ok=True)
    need = {int(u.split("_")[1]) for u in show.utt_id}
    audio, idx = {}, -1
    for batch in pq.ParquetFile(args.parquet).iter_batches(batch_size=64, columns=["audio"]):
        for rec in batch.to_pylist():
            idx += 1
            if idx in need:
                audio[idx] = rec["audio"]["bytes"]
        if len(audio) == len(need):
            break

    colour = {"correct": "green", "accented": "yellow", "wrong": "red"}
    rows = []
    for r in show.itertuples():
        name = f"{r.utt_id}.wav"
        (dest / name).write_bytes(audio[int(r.utt_id.split("_")[1])])
        sent = " ".join(f"<mark>{html.escape(w)}</mark>" if k == r.word_index else html.escape(w)
                        for k, w in enumerate(r.text.split()))
        rows.append(f"""<tr>
  <td><audio controls preload="none" src="{name}"></audio></td>
  <td class="sent">{sent}</td>
  <td><b>{html.escape(r.word.lower())}</b><br><span class="dim">sound {int(r.phone_index) + 1} of {int(r.n_phones_in_word)}</span></td>
  <td>{html.escape(say(r.expected))}</td>
  <td>{html.escape(say(r.heard))}</td>
  <td>{html.escape(r.why)}</td>
  <td class="num">{r.human_score:.1f} / 2</td>
  <td><span class="dot {colour[r.backend]}"></span>{colour[r.backend]}</td>
</tr>""")

    summary = "".join(f"<li>{html.escape(k)}: <b>{v}</b></li>" for k, v in counts.items())
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Missed mistakes</title>
<style>
  :root {{ --bg:#fff; --fg:#1b1b1f; --dim:#6b6b76; --line:#e4e4ea; --mark:#ffe58a;
          --green:#2e9e5b; --yellow:#d9a400; --red:#d64541; }}
  @media (prefers-color-scheme: dark) {{
    :root {{ --bg:#16161a; --fg:#ececf1; --dim:#9a9aa6; --line:#2c2c34; --mark:#6b5a12; }}
  }}
  body {{ background:var(--bg); color:var(--fg); font:15px/1.45 system-ui, sans-serif; margin:0; padding:24px 16px; }}
  h1 {{ font-size:20px; margin:0 0 4px; }}
  p, ul {{ color:var(--dim); margin:0 0 16px; max-width:75ch; }}
  .wrap {{ overflow-x:auto; }}
  table {{ border-collapse:collapse; width:100%; min-width:960px; }}
  th, td {{ text-align:left; padding:8px 10px; border-bottom:1px solid var(--line); vertical-align:middle; }}
  th {{ font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:var(--dim); font-weight:600; }}
  mark {{ background:var(--mark); color:inherit; padding:0 3px; border-radius:3px; }}
  .num {{ font-variant-numeric:tabular-nums; white-space:nowrap; }}
  .dim {{ color:var(--dim); font-size:12px; }}
  .dot {{ display:inline-block; width:10px; height:10px; border-radius:50%; margin-right:6px; }}
  .dot.green {{ background:var(--green); }} .dot.yellow {{ background:var(--yellow); }} .dot.red {{ background:var(--red); }}
  audio {{ width:220px; height:32px; }}
</style></head><body>
<h1>Real mistakes our grading marked green</h1>
<p>Teachers rated these sounds <b>wrong</b>, but our best version of the "perfect" grading gave them
<b>green</b>. There are {len(missed)} in the test half; this page shows {len(show)}. Each clip is the
whole sentence, and the word is highlighted. Listen and decide: did the speaker really get it wrong,
or were the teachers too harsh?</p>
<ul>{summary}</ul>
<p>Teacher score: 0 = wrong, 1 = heavy accent, 2 = correct (average of 5 teachers).
"Backend today" = what Juan's current rules would have shown.</p>
<div class="wrap"><table>
<thead><tr><th>Listen</th><th>Sentence</th><th>Word</th><th>Should be</th><th>Model heard</th>
<th>Why it went green</th><th>Teachers</th><th>Backend today</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody></table></div>
</body></html>"""
    (dest / "index.html").write_text(page, encoding="utf-8")
    print(f"{len(missed)} missed mistakes; showing {len(show)} -> {dest / 'index.html'}")
    print(counts.to_string())


if __name__ == "__main__":
    main()
