"""The "understood?" check: would a listener still recognise the word?

Exact-sound grading marks "this" said as "dis" wrong, yet anyone understands it. This
check asks a different question: given the sounds the model heard, is the target word
still the most likely word, or does it sound more like a *different* common word
("ship" heard as "sheep")?

How it works:
  1. Every common English word (CMUdict + wordfreq) gets its pronunciation in IPA.
  2. Distance from the heard sounds to each word's sounds: an edit distance where swapping
     near-identical sounds (oː/oʊ, a/ʌ) is cheap and dropping or changing sounds costs more.
  3. Each word's score = distance - FREQ_WEIGHT * how common it is (zipf). Listeners expect
     common words, so "dis" stays "this" rather than the rare "diss".
  4. Understood if the target is the best match, or within MARGIN of it, and not too garbled.

Usage (from the repo root):
    ml/.venv/Scripts/python ml/analysis/understood.py this "d i s"
    ml/.venv/Scripts/python ml/analysis/understood.py ship "ʃ i p"
    ml/.venv/Scripts/python ml/analysis/understood.py --evaluate      # compare with teachers
"""

import argparse
import json
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "ml"))
from phonemes import arpabet_to_ipa  # noqa: E402

OUT = REPO / "ml" / "analysis" / "out"

# --- Tunable settings (calibrate these with --evaluate) ---------------------------------
# Two word types. Function words ("this", "is", "the") are predictable from the sentence, so a
# listener fills them in ("what is dis" is clear). Content words (nouns, verbs, adjectives:
# "text", "ship") carry the meaning and can't be guessed, so they are checked more strictly
# ("I got a tixt" is unclear).
FUNCTION_FREQ_WEIGHT = 0.25  # how much "common words are expected" helps, per zipf point
FUNCTION_MARGIN = 0.0        # target only has to tie the best competing word
CONTENT_FREQ_WEIGHT = 0.1    # content words get much less help from being common...
CONTENT_MARGIN = 0.3         # ...and must beat every competing word by this much
STRESSED_VOWEL_RULE = True   # content words fail if their stressed vowel became another vowel
MAX_COST_PER_SOUND = 0.6  # above this average distance per sound, the word is too garbled
MIN_ZIPF = 3.0      # ignore words rarer than this (zipf 3 = about 1 per million words)

# Real English words of 1-2 letters (everything else that short is an abbreviation or a name).
SHORT_WORDS = {
    "a", "i", "am", "an", "as", "at", "be", "by", "do", "go", "he", "hi", "if", "in", "is",
    "it", "me", "my", "no", "of", "oh", "ok", "on", "or", "ox", "so", "to", "up", "us", "we",
}

# Short, usually unstressed words a listener can predict from the sentence.
FUNCTION_WORDS = {
    "a", "an", "the", "this", "that", "these", "those", "is", "am", "are", "was", "were",
    "be", "been", "do", "does", "did", "have", "has", "had", "to", "of", "in", "on", "at",
    "for", "from", "by", "with", "as", "and", "or", "but", "if", "so", "it", "its", "i",
    "you", "he", "she", "we", "they", "me", "him", "her", "us", "them", "my", "your",
    "his", "our", "their", "can", "will", "would", "could", "should", "not", "there",
}

# --- Sound distances ---------------------------------------------------------------------
NEAR = 0.3          # same sound written differently (model symbols vs dictionary symbols)
AMBIGUOUS = 0.4     # the model writes "i" for both short ɪ and long iː (same for u/ʊ), so it
                    # is weak evidence either way
VOWEL_SUB = 0.8     # different vowel ("ship" vs "sheep")
SIMILAR_CONS = 0.5  # typical accent swap (th/d, v/b, s/z): small on its own; a real competing
                    # word ("sink" for "think") is what makes it a failure
CONS_SUB = 1.0      # different consonant
CROSS_SUB = 1.5     # vowel <-> consonant
VOWEL_INDEL = 0.7   # an added or dropped vowel ("eschool")
CONS_INDEL = 1.0    # an added or dropped consonant

_VOWEL_CHARS = set("aeiouæɑɒɔəɚɛɜɪʊʌɐᵻ")

# Pairs the model and the dictionary write differently for (nearly) the same sound.
_NEAR_PAIRS = [
    ("o", "oʊ"), ("o", "ɔ"), ("e", "eɪ"), ("e", "ɛ"), ("a", "ʌ"), ("a", "ɑ"),
    ("ɐ", "ə"), ("ɐ", "ʌ"), ("ə", "ʌ"), ("ə", "ɚ"), ("ɜ", "ɚ"), ("ɔ", "ɑ"),
    ("ɾ", "t"), ("ɾ", "d"), ("r", "ɹ"), ("ɫ", "l"), ("g", "ɡ"),
]
_NEAR = {frozenset(p) for p in _NEAR_PAIRS}
_AMBIGUOUS = {frozenset(p) for p in [("i", "ɪ"), ("u", "ʊ")]}

# Consonant swaps typical of accents: same mouth place, or voiced/voiceless twins.
_SIMILAR_PAIRS = [
    ("ð", "d"), ("ð", "z"), ("ð", "v"), ("θ", "t"), ("θ", "s"), ("θ", "f"),
    ("b", "v"), ("ʃ", "tʃ"), ("ʃ", "s"), ("dʒ", "j"), ("dʒ", "ʒ"), ("tʃ", "t"),
    ("p", "b"), ("t", "d"), ("k", "ɡ"), ("f", "v"), ("s", "z"), ("θ", "ð"), ("ʃ", "ʒ"),
    ("n", "ŋ"), ("m", "n"),
]
_SIMILAR = {frozenset(p) for p in _SIMILAR_PAIRS}


def norm(p: str) -> str:
    """Drop length marks and tie bars so iː == i and t͡ʃ == tʃ."""
    return p.replace("ː", "").replace("͡", "").replace("ˑ", "")


def is_vowel(p: str) -> bool:
    return bool(p) and p[0] in _VOWEL_CHARS


def sub_cost(a: str, b: str) -> float:
    a, b = norm(a), norm(b)
    if a == b:
        return 0.0
    if frozenset((a, b)) in _NEAR:
        return NEAR
    if frozenset((a, b)) in _AMBIGUOUS:
        return AMBIGUOUS
    va, vb = is_vowel(a), is_vowel(b)
    if va and vb:
        return VOWEL_SUB
    if not va and not vb:
        return SIMILAR_CONS if frozenset((a, b)) in _SIMILAR else CONS_SUB
    return CROSS_SUB


def indel_cost(p: str) -> float:
    return VOWEL_INDEL if is_vowel(p) else CONS_INDEL


# --- Lexicon -------------------------------------------------------------------------------

class Lexicon:
    """Common words with IPA pronunciations, grouped by length for fast distance search."""

    def __init__(self, min_zipf: float = MIN_ZIPF):
        cache = OUT / f"lexicon_zipf{min_zipf:g}.json"
        if cache.exists():
            entries = [(w, tuple(p), z) for w, p, z in json.loads(cache.read_text(encoding="utf-8"))]
        else:
            entries = self._build(min_zipf)
            OUT.mkdir(parents=True, exist_ok=True)
            cache.write_text(json.dumps(entries, ensure_ascii=False), encoding="utf-8")
        self.entries = entries  # list of (word, tuple_of_ipa, zipf)
        self.prons: dict[str, list[tuple[str, ...]]] = {}
        for w, pron, _ in entries:
            self.prons.setdefault(w, []).append(pron)
        self.zipf = {w: z for w, _, z in entries}

        self.symbols = sorted({p for _, pron, _ in entries for p in pron})
        self.sym_id = {s: i for i, s in enumerate(self.symbols)}
        self.by_len: dict[int, tuple[np.ndarray, list[str], np.ndarray]] = {}
        groups: dict[int, list] = {}
        for w, pron, z in entries:
            groups.setdefault(len(pron), []).append((w, pron, z))
        for n, items in groups.items():
            ids = np.array([[self.sym_id[p] for p in pron] for _, pron, _ in items], dtype=np.int32)
            self.by_len[n] = (ids, [w for w, _, _ in items], np.array([z for _, _, z in items]))

    @staticmethod
    def _build(min_zipf: float):
        import cmudict
        from wordfreq import zipf_frequency

        entries = []
        for word, prons in cmudict.dict().items():
            # Skip abbreviations and letter names ("dc", "nbc", "co"): no vowel letters, or
            # 1-2 letters and not a real short word.
            if not word.isalpha() or not any(c in "aeiouy" for c in word):
                continue
            if len(word) <= 2 and word not in SHORT_WORDS:
                continue
            z = zipf_frequency(word, "en")
            if z < min_zipf:
                continue
            for pron in prons:
                try:
                    entries.append((word, tuple(arpabet_to_ipa(p) for p in pron), z))
                except ValueError:
                    pass
        return entries

    def add_symbol(self, s: str) -> int:
        """Heard symbols the dictionary never uses (oː, ɐ ...) still need an id."""
        if s not in self.sym_id:
            self.sym_id[s] = len(self.symbols)
            self.symbols.append(s)
            _cost_matrix.cache_clear()
        return self.sym_id[s]


@lru_cache(maxsize=1)
def _cost_matrix(symbols: tuple[str, ...]):
    n = len(symbols)
    sub = np.array([[sub_cost(a, b) for b in symbols] for a in symbols])
    indel = np.array([indel_cost(s) for s in symbols])
    return sub, indel


def distances(heard: list[str], lex: Lexicon, lengths) -> list[tuple[np.ndarray, list[str], np.ndarray]]:
    """Weighted edit distance from `heard` to every word of the given lengths (vectorised)."""
    h = [lex.add_symbol(p) for p in heard]
    sub, indel = _cost_matrix(tuple(lex.symbols))
    out = []
    for n in lengths:
        if n not in lex.by_len:
            continue
        ids, words, zipf = lex.by_len[n]
        N = len(words)
        # prev[j] = cost of matching heard[:i] with word[:j], for all words at once.
        prev = np.zeros((N, n + 1))
        prev[:, 1:] = np.cumsum(indel[ids], axis=1)
        for hi in h:
            cur = np.empty_like(prev)
            cur[:, 0] = prev[:, 0] + indel[hi]
            sub_row = sub[hi][ids]  # (N, n): cost of heard sound vs each word sound
            for j in range(1, n + 1):
                cur[:, j] = np.minimum.reduce([
                    prev[:, j - 1] + sub_row[:, j - 1],     # match / substitute
                    prev[:, j] + indel[hi],                   # extra heard sound
                    cur[:, j - 1] + indel[ids[:, j - 1]],     # dropped word sound
                ])
            prev = cur
        out.append((prev[:, n], words, zipf))
    return out


_LEX: Lexicon | None = None


def lexicon() -> Lexicon:
    global _LEX
    if _LEX is None:
        _LEX = Lexicon()
    return _LEX


@lru_cache(maxsize=1)
def _cmu() -> dict:
    import cmudict
    return cmudict.dict()


def _align_ops(heard: list[str], pron: list[str]) -> tuple[float, list[tuple[int | None, int | None]]]:
    """Weighted alignment (same costs as the distance search) with backtrace.

    Returns (distance, [(pron_index or None, heard_index or None), ...]).
    """
    n, m = len(pron), len(heard)
    dp = np.zeros((n + 1, m + 1))
    for i in range(1, n + 1):
        dp[i, 0] = dp[i - 1, 0] + indel_cost(pron[i - 1])
    for j in range(1, m + 1):
        dp[0, j] = dp[0, j - 1] + indel_cost(heard[j - 1])
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            dp[i, j] = min(dp[i - 1, j - 1] + sub_cost(pron[i - 1], heard[j - 1]),
                           dp[i - 1, j] + indel_cost(pron[i - 1]),
                           dp[i, j - 1] + indel_cost(heard[j - 1]))
    ops, i, j = [], n, m
    while i > 0 or j > 0:
        if i > 0 and j > 0 and np.isclose(dp[i, j], dp[i - 1, j - 1] + sub_cost(pron[i - 1], heard[j - 1])):
            ops.append((i - 1, j - 1)); i, j = i - 1, j - 1
        elif i > 0 and np.isclose(dp[i, j], dp[i - 1, j] + indel_cost(pron[i - 1])):
            ops.append((i - 1, None)); i -= 1
        else:
            ops.append((None, j - 1)); j -= 1
    return float(dp[n, m]), ops[::-1]


def stressed_vowel(target: str, heard: list[str]) -> dict | None:
    """What happened to the word's main stressed vowel ("text": the ɛ)?

    Uses the dictionary pronunciation closest to what was heard. Returns None if the word has
    no stressed vowel in CMUdict; otherwise {expected, heard, changed}. "changed" means it became
    a clearly different vowel or disappeared. Near-identical spellings (oː/oʊ) and the model's
    ambiguous "i" don't count.
    """
    best = None
    for arpa in _cmu().get(target.lower(), []):
        try:
            ipa = [arpabet_to_ipa(p) for p in arpa]
        except ValueError:
            continue
        stress = [int(p[-1]) if p[-1].isdigit() else None for p in arpa]
        dist, ops = _align_ops(heard, ipa)
        if best is None or dist < best[0]:
            best = (dist, ipa, stress, ops)
    if best is None:
        return None
    _, ipa, stress, ops = best
    primary = [i for i, s in enumerate(stress) if s == 1] or [i for i, s in enumerate(stress) if s == 2]
    if not primary:
        return None
    k = primary[0]
    h = next((heard[hj] for pi, hj in ops if pi == k and hj is not None), None)
    changed = h is None or sub_cost(ipa[k], h) >= VOWEL_SUB
    return {"expected": ipa[k], "heard": h, "changed": changed}


def check(target: str, heard: list[str], freq_weight: float | None = None, margin: float | None = None,
          max_cost_per_sound: float = MAX_COST_PER_SOUND) -> dict:
    """Is `target` still recognisable from the `heard` sounds?

    freq_weight / margin default to the function-word or content-word settings.
    """
    lex = lexicon()
    target = target.lower()
    if target not in lex.prons:
        return {"word": target, "understood": None, "reason": "word not in the common-word dictionary"}
    is_function = target in FUNCTION_WORDS
    word_type = "function" if is_function else "content"
    if freq_weight is None:
        freq_weight = FUNCTION_FREQ_WEIGHT if is_function else CONTENT_FREQ_WEIGHT
    if margin is None:
        margin = FUNCTION_MARGIN if is_function else CONTENT_MARGIN
    if not heard:
        return {"word": target, "word_type": word_type, "understood": False, "reason": "nothing heard",
                "best_word": None}

    n = len(heard)
    lengths = range(max(1, n - 2), n + 3)
    # Frequency only pushes *rare* words down: a competitor can't win just by being more
    # common than the target ("the" must not beat "this" because "the" is everywhere).
    t_zipf = lex.zipf[target]
    scored: dict[str, tuple[float, float]] = {}  # word -> (score, distance), best pronunciation
    for dist, words, zipf in distances(heard, lex, lengths):
        score = dist - freq_weight * np.minimum(zipf, t_zipf)
        for w, s, dd in zip(words, score, dist):
            if w not in scored or s < scored[w][0]:
                scored[w] = (float(s), float(dd))
    # Make sure the target is scored even if its length is outside the window.
    if target not in scored:
        for dist, words, zipf in distances(heard, lex, {len(p) for p in lex.prons[target]}):
            for w, dd, z in zip(words, dist, zipf):
                if w == target:
                    s = float(dd - freq_weight * t_zipf)
                    if target not in scored or s < scored[target][0]:
                        scored[target] = (s, float(dd))

    ranked = sorted(scored.items(), key=lambda kv: kv[1][0])
    t_score, t_dist = scored[target]
    # Homophones ("two"/"too", "live"/"Liv") sound exactly like the target, so they can't make
    # it harder to understand: leave them out of the competition.
    target_prons = set(lex.prons[target])
    others = [(w, s) for w, (s, _) in ranked
              if w != target and not target_prons & set(lex.prons[w])]
    rival, rival_score = others[0] if others else (None, float("inf"))
    lead = rival_score - t_score  # how clearly the target beats the closest other word
    n_target = min(len(p) for p in lex.prons[target])
    garbled = t_dist / max(n_target, 1) > max_cost_per_sound
    sv = stressed_vowel(target, heard) if (STRESSED_VOWEL_RULE and not is_function) else None

    if garbled:
        understood, reason = False, "too many sounds changed or missing"
    elif lead < margin - 1e-9:
        understood = False
        reason = (f'sounds more like "{rival}"' if lead < 0
                  else f'too close to "{rival}" (important word, needs to be clearer)')
    elif sv and sv["changed"]:
        understood = False
        heard_v = f"/{sv['heard']}/" if sv["heard"] else "nothing"
        reason = f"the stressed vowel /{sv['expected']}/ became {heard_v} (important word, may be misheard)"
    else:
        understood, reason = True, "the word still sounds most like itself"
    return {
        "word": target, "word_type": word_type, "understood": understood, "reason": reason,
        "best_word": target if lead >= 0 else rival, "target_distance": round(t_dist, 2),
        "gap": round(-lead, 2), "competitors": [w for w, _ in others[:3]],
    }


# --- Evaluation against teachers -------------------------------------------------------

def evaluate(csv_path: Path):
    import pandas as pd
    from scipy.stats import spearmanr

    d = pd.read_csv(csv_path)
    rows = []
    for (utt, wi), g in d.groupby(["utt_id", "word_index"], sort=False):
        heard = [h for h in g.heard.fillna("") if h]
        word = g.word.iloc[0]
        r = check(word, heard)
        if r["understood"] is None:
            continue
        rows.append({"utt_id": utt, "word": word, "heard": " ".join(heard),
                     "teacher_accuracy": g.word_accuracy.iloc[0], "sentence": g.text.iloc[0],
                     "word_index": wi, **{k: r[k] for k in
                     ("word_type", "understood", "reason", "best_word", "target_distance", "gap")}})
    res = pd.DataFrame(rows)
    OUT.mkdir(parents=True, exist_ok=True)
    res.to_csv(OUT / "understood_words.csv", index=False)

    print(f"{len(res)} words checked ({d.utt_id.nunique()} recordings)")
    print(f"understood: {res.understood.mean():.0%}\n")
    print("Teacher word accuracy (0-10) vs our check:")
    print(res.groupby("teacher_accuracy").understood.agg(["count", "mean"]).rename(
        columns={"count": "words", "mean": "share understood"}).round(2).to_string())
    rho, _ = spearmanr(-res.gap, res.teacher_accuracy)
    print(f"\nSpearman (how clearly the word wins vs teacher accuracy): {rho:.2f}")
    for cut in (4, 6):
        t = res.teacher_accuracy >= cut
        agree = (t == res.understood).mean()
        print(f"If teachers' 'understood' means accuracy >= {cut}: agreement {agree:.0%}")
    fails = res[~res.understood & (res.teacher_accuracy >= 8)]
    if len(fails):
        print("\nWe say NOT understood but teachers rated 8+ (look at these):")
        print(fails[["word", "heard", "best_word", "teacher_accuracy"]].head(10).to_string(index=False))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("word", nargs="?")
    ap.add_argument("heard", nargs="?", help='heard sounds separated by spaces, e.g. "d i s"')
    ap.add_argument("--evaluate", action="store_true")
    ap.add_argument("--csv", type=Path, default=OUT / "phones_train.csv")
    args = ap.parse_args()
    if args.evaluate:
        evaluate(args.csv)
    elif args.word and args.heard is not None:
        r = check(args.word, args.heard.split())
        mark = "✓ understood" if r["understood"] else "✗ not understood"
        print(f'{args.word}: {mark}. {r["reason"]}')
        if r.get("competitors"):
            print(f'  closest other words: {", ".join(r["competitors"])}')
    else:
        ap.error('give a word and the heard sounds, e.g. this "d i s", or --evaluate')


if __name__ == "__main__":
    main()
