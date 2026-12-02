"""Fair evaluation of the "perfect" grading on a balanced test set.

speechocean762 is lopsided (about 96% of sounds rated correct), so "say everything is correct"
already agrees with teachers 96% of the time. This script avoids that trap:

  - Tune on the train half, test on the test half (different speakers).
  - Test on BALANCED samples: equal numbers of correct / accented / wrong sounds (1/3 each), and
    a 50/50 version (correct vs not correct).
  - Report only numbers "always green" can't game: how many real mistakes are flagged
    (catch rate), how many correct sounds are wrongly flagged (false alarms), balanced accuracy
    and kappa. "Always green" and "always red" are included for comparison.

Usage (from the repo root, after extract_phones.py has run on both halves):
    ml/.venv/Scripts/python ml/analysis/balanced_eval.py
"""

import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import cohen_kappa_score

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "ml" / "analysis" / "out"
for cand in [REPO.parent / "backend-pr2" / "backend", REPO / "backend"]:
    if (cand / "scoring.py").exists():
        sys.path.insert(0, str(cand))
        break
import scoring  # noqa: E402

LABELS = ["correct", "accented", "wrong"]
GRADE = {"ok": "correct", "close": "accented", "wrong": "wrong"}  # app colour -> teacher label
RANK = {"correct": 0, "accented": 1, "wrong": 2}

# Mistakes the lessons teach: never forgiven by the equivalents list.
LESSON_MISTAKES = {
    ("ð", "d"), ("ð", "z"), ("θ", "t"), ("θ", "s"), ("θ", "f"), ("ɪ", "i"), ("ɪ", "iː"),
    ("ʃ", "tʃ"), ("v", "b"), ("v", "w"), ("z", "s"), ("dʒ", "j"),
}


def load(path: Path) -> pd.DataFrame:
    d = pd.read_csv(path)
    d = d[d.status != "extra"].copy()
    d["confidence"] = d.confidence.fillna(0.0)
    d["heard"] = d.heard.fillna("")
    d["teacher"] = d.human_score.round().map({2: "correct", 1: "accented", 0: "wrong"})
    return d


# For the "perfect" level the spelling list may only forgive TRUE spelling differences: the same
# sound written another way by the model. Any pair where the speaker made a different sound is
# removed (saved to spelling_list.csv, since some may be fine for the "understandable" level).
SPELLING_VARIANTS = {
    ("iː", "i"), ("uː", "u"), ("ʊ", "u"),              # long vs short mark, same vowel
    ("ɔː", "oː"), ("ɔː", "ɔ"), ("ɔː", "o"),            # "aw" written as a pure o / short aw
    ("oʊ", "oː"), ("oʊ", "o"),                         # "o" (go) written without the glide
    ("eɪ", "e"), ("eɪ", "eː"),                         # "ay" (day) written without the glide
    ("ɑː", "a"), ("ɑː", "aː"), ("ʌ", "a"),             # "a" (father) / "u" (cup) written as a
    ("ə", "ʌ"), ("ə", "ɐ"),                            # soft uh written as stressed / other uh
    ("ɜː", "ɚ"), ("ə", "ɚ"), ("ɚ", "ɹ"), ("ə", "ɹ"),   # "er" and "uh + r" written together
    ("ɔː", "ɑː"),                                      # caught = cot, normal for many Americans
    ("t", "ɾ"), ("d", "ɾ"),                            # quick d in "water", "ladder"
    ("h", "x"),                                        # h written as a rougher h
    ("iː", "i5"),                                      # model token glitch
}

SPELLING_REASON = "same sound, written differently by the model"
REMOVED_REASON = "a different sound: a real mistake for 'perfect' (may be fine for 'understandable')"


def learn_equivalents(train: pd.DataFrame, min_count=8, min_share_ok=0.8) -> set:
    w = train[train.status == "wrong"]
    t = w.assign(ok=w.teacher == "correct").groupby(["expected", "heard"]).ok.agg(["size", "mean"])
    eq = {k for k, r in t.iterrows() if r["size"] >= min_count and r["mean"] >= min_share_ok}
    return eq - LESSON_MISTAKES


def add_word_check(df: pd.DataFrame, eq: set, col: str = "word_bad_share") -> pd.DataFrame:
    """Share of each word's sounds that are off, even after forgiving.

    A sound counts as fine if the model heard it, it's on the spelling list, or it was dropped but
    the second check is fairly sure it was there. Must run on whole recordings, before sampling.
    """
    fine = ((df.status == "ok")
            | ((df.status == "wrong") & pd.Series(list(zip(df.expected, df.heard)), index=df.index).isin(eq))
            | ((df.status == "missing") & (df.fa_gop.fillna(-99) >= 0.0)))
    df = df.copy()
    df[col] = (~fine).groupby([df.utt_id, df.word_index]).transform("mean")
    return df


# --- Graders: each returns the teacher-style label (correct / accented / wrong) per sound ----

def g_always(df, label):
    return np.full(len(df), label)


def g_current(df):
    """The backend's scoring.py as it is today."""
    out = []
    for s, e, h, c in zip(df.status, df.expected, df.heard, df.confidence):
        if s == "ok":
            out.append("correct")
        elif s == "wrong" and (scoring.is_near_miss(e, h) or c >= scoring.CLOSE_SCORE):
            out.append("accented")
        else:
            out.append("wrong")
    return np.array(out)


def g_improved(df, eq, swaps_close=True, gop_missing=None, gop_swap_ok=None, gop_swap_wrong=None,
               word_check=None, word_col="word_bad_share"):
    """Our changes, switchable one by one.

    word_check: if this share (or more) of a word's sounds are off, the word is broken and every
    sound in it is graded by the strict backend rules: no spelling list, no forgiving.
    """
    strict = g_current(df)
    broken = (df[word_col].values >= word_check) if word_check is not None else np.zeros(len(df), bool)
    out = []
    for i, (s, e, h, c, g) in enumerate(zip(df.status, df.expected, df.heard, df.confidence, df.fa_gop.fillna(-99))):
        if broken[i]:
            out.append(strict[i])
        elif s == "ok" or (s == "wrong" and (e, h) in eq):
            out.append("correct")
        elif s == "missing":
            out.append("correct" if gop_missing is not None and g >= gop_missing else "wrong")
        else:  # a swap
            if gop_swap_ok is not None and g >= gop_swap_ok:
                out.append("correct")
            elif gop_swap_wrong is not None and g < gop_swap_wrong:
                out.append("wrong")
            elif swaps_close or scoring.is_near_miss(e, h) or c >= scoring.CLOSE_SCORE:
                out.append("accented")
            else:
                out.append("wrong")
    return np.array(out)


# --- Fair metrics -------------------------------------------------------------------------

def metrics(y, p) -> dict:
    y, p = np.asarray(y), np.asarray(p)
    rec = {lab: np.mean(p[y == lab] == lab) for lab in LABELS if (y == lab).any()}
    return {
        "wrong caught (red)": np.mean(p[y == "wrong"] == "wrong"),
        "mistakes flagged (red or yellow)": np.mean(p[y != "correct"] != "correct"),
        "correct sounds flagged": np.mean(p[y == "correct"] != "correct"),
        "correct sounds marked red": np.mean(p[y == "correct"] == "wrong"),
        "balanced accuracy": np.mean(list(rec.values())),
        "kappa": cohen_kappa_score([RANK[v] for v in y], [RANK[v] for v in p], weights="quadratic"),
    }


def balanced_sample(df, classes: dict, seed=0) -> pd.DataFrame:
    """classes: {name: mask}. Same number of rows from each class (the smallest class size)."""
    n = min(int(m.sum()) for m in classes.values())
    parts = [df[m].sample(n, random_state=seed) for m in classes.values()]
    return pd.concat(parts)


def tune(train_bal: pd.DataFrame, eq: set, word_checks=(None,), word_col="word_bad_share") -> dict:
    """Pick forced-alignment cut-offs (and the word check) on the balanced train sample."""
    y = train_bal.teacher.values
    best = (-1, None)
    for wc in word_checks:
        for gm in [None, 0.0, -1.0, -2.0, -3.0, -4.0, -5.0]:
            for so in [None, 0.0, -0.5, -1.0, -2.0]:
                for sw in [None, -2.0, -3.0, -4.0, -5.0, -6.0, -8.0]:
                    if so is not None and sw is not None and sw >= so:
                        continue
                    p = g_improved(train_bal, eq, gop_missing=gm, gop_swap_ok=so, gop_swap_wrong=sw,
                                   word_check=wc, word_col=word_col)
                    score = metrics(y, p)["balanced accuracy"]
                    if score > best[0]:
                        best = (score, {"gop_missing": gm, "gop_swap_ok": so, "gop_swap_wrong": sw,
                                        "word_check": wc, "word_col": word_col})
    return best[1]


def save_spelling_list(train: pd.DataFrame, eq: set, kept: set) -> None:
    """Write every learned pair, kept or removed, to ml/analysis/spelling_list.csv (committed)."""
    w = train[train.status == "wrong"]
    t = w.assign(ok=w.teacher == "correct").groupby(["expected", "heard"]).ok.agg(["size", "mean"])
    from export_missed import say  # plain-English sound names
    rows = [{"should_be": say(e), "model_heard": say(h), "expected": e, "heard": h, "times_seen": int(t.loc[(e, h), "size"]),
             "teachers_said_correct": round(float(t.loc[(e, h), "mean"]), 3),
             "perfect_level": "keep" if (e, h) in kept else "removed",
             "reason": SPELLING_REASON if (e, h) in kept else REMOVED_REASON} for e, h in eq]
    (pd.DataFrame(rows).sort_values(["perfect_level", "times_seen"], ascending=[True, False])
     .to_csv(Path(__file__).with_name("spelling_list.csv"), index=False))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--train", type=Path, default=OUT / "phones_train.csv")
    ap.add_argument("--test", type=Path, default=OUT / "phones_test.csv")
    args = ap.parse_args()

    train, test = load(args.train), load(args.test)
    for name, df in [("train half", train), ("test half", test)]:
        c = df.teacher.value_counts()
        print(f"{name}: {df.utt_id.nunique()} recordings, {len(df):,} sounds "
              f"(correct {c.get('correct', 0):,}, accented {c.get('accented', 0):,}, wrong {c.get('wrong', 0):,})")

    eq = learn_equivalents(train)
    print(f"\nequivalents learned on the train half: {len(eq)} (lesson mistakes excluded)")
    eq_strict = eq & SPELLING_VARIANTS
    print(f"strict spelling list (true spelling differences only): {len(eq_strict)} kept, "
          f"{len(eq - eq_strict)} removed -> spelling_list.csv")
    save_spelling_list(train, eq, eq_strict)
    train, test = add_word_check(train, eq), add_word_check(test, eq)
    train = add_word_check(train, eq_strict, "word_bad_share_strict")
    test = add_word_check(test, eq_strict, "word_bad_share_strict")

    thirds = lambda df: {lab: (df.teacher == lab).values for lab in LABELS}  # noqa: E731
    train_bal = balanced_sample(train, thirds(train))
    best_old = tune(train_bal, eq)
    print(f"cut-offs tuned on the balanced train half (no word check): {best_old}")
    best = tune(train_bal, eq, word_checks=[0.34, 0.4, 0.5, 0.6, 0.67, 0.75, 1.0])
    print(f"cut-offs tuned on the balanced train half (with word check): {best}")
    best_strict = tune(train_bal, eq_strict, word_checks=[0.34, 0.4, 0.5, 0.6, 0.67, 0.75, 1.0],
                       word_col="word_bad_share_strict")
    print(f"cut-offs tuned on the balanced train half (word check + strict list): {best_strict}")

    graders = {
        "always green (everything correct)": lambda df: g_always(df, "correct"),
        "always red (everything wrong)": lambda df: g_always(df, "wrong"),
        "backend today (scoring.py)": g_current,
        "+ swaps close + equivalents": lambda df: g_improved(df, eq),
        "+ forced alignment, dropped sounds": lambda df: g_improved(df, eq, gop_missing=best_old["gop_missing"]),
        "+ forced alignment, swaps too (tuned)": lambda df: g_improved(df, eq, **best_old),
        "+ word check (broken word = strict)": lambda df: g_improved(df, eq, **best),
        "+ strict spelling list (real mistakes removed)": lambda df: g_improved(df, eq_strict, **best_strict),
    }

    rows = {}
    for title, sample in [
        ("BALANCED 1/3 each (correct / accented / wrong)", balanced_sample(test, thirds(test))),
        ("BALANCED 50/50 (correct vs not correct)",
         balanced_sample(test, {"correct": (test.teacher == "correct").values,
                                "not": (test.teacher != "correct").values})),
    ]:
        print(f"\n=== Test half, {title}: {len(sample):,} sounds ===")
        table = pd.DataFrame({name: metrics(sample.teacher.values, fn(sample)) for name, fn in graders.items()}).T
        rows[title] = table
        fmt = {c: ("{:.2f}" if c == "kappa" else "{:.0%}") for c in table.columns}
        print(table.apply(lambda col: col.map(fmt[col.name].format)).to_string())

    pd.concat(rows, names=["test set", "grader"]).to_csv(OUT / "balanced_results.csv")
    print(f"\nsaved {OUT / 'balanced_results.csv'}")


if __name__ == "__main__":
    main()
