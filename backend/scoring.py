from align import is_vowel

# Cut-offs on forced-alignment goodness (gop), calibrated against speechocean762 teacher scores
# in ml/analysis/balanced_eval.py.
GOP_MISSING_OK = 0.0
GOP_SWAP_OK = -0.5
GOP_SWAP_WRONG = -6.0
WORD_CHECK = 0.6  # a word with this share of its sounds off is graded with the strict rules
CLOSE_SCORE = 0.25  # strict rules, and when forced alignment fails
CREDIT = {"ok": 1.0, "close": 0.6, "wrong": 0.0, "missing": 0.0}
EXTRA_PENALTY = 0.5

# Same sound, written with a different symbol by the model (ml/analysis/spelling_list.csv, "keep").
SPELLING_VARIANTS = {
    ("iː", "i"), ("ə", "ʌ"), ("ə", "ɐ"), ("ɔː", "oː"), ("oʊ", "oː"), ("ə", "ɚ"), ("ɜː", "ɚ"),
    ("ɔː", "ɔ"), ("ɑː", "a"), ("t", "ɾ"), ("ɔː", "ɑː"), ("ʊ", "u"), ("uː", "u"), ("oʊ", "o"),
    ("eɪ", "e"), ("eɪ", "eː"), ("ə", "ɹ"), ("ɚ", "ɹ"), ("ɑː", "aː"), ("ɔː", "o"), ("iː", "i5"),
    ("d", "ɾ"),
}

# Spanish-speaker mistakes the lessons teach. The general cut-offs would grade most of these
# "close", which passes a lesson, so they stay wrong unless the model was torn.
LESSON_MISTAKES = {
    ("ð", "d"), ("ð", "z"), ("θ", "t"), ("θ", "s"), ("θ", "f"), ("ɪ", "i"), ("ɪ", "iː"),
    ("ʃ", "tʃ"), ("v", "b"), ("v", "w"), ("z", "s"), ("dʒ", "j"), ("h", "x"), ("ʌ", "a"),
}

_NEAR_VOWELS = [
    ("ɪ", "i"), ("ɪ", "iː"), ("i", "iː"),
    ("ʊ", "u"), ("ʊ", "uː"), ("u", "uː"),
    ("ɛ", "e"), ("æ", "ɛ"), ("æ", "a"),
    ("ɑː", "a"), ("ɑ", "a"), ("ɑː", "ɑ"), ("ʌ", "a"), ("ʌ", "ə"), ("ə", "ɚ"),
    ("ɔː", "o"), ("oʊ", "o"), ("eɪ", "e"),
]
NEAR_VOWELS = {frozenset(p) for p in _NEAR_VOWELS}

# Must match frontend/src/lib/tips.ts
TIP_BY_EXPECTED = {
    "ð": "th_voiced",
    "θ": "th_voiceless",
    "ɪ": "short_i",
    "ʃ": "sh_vs_ch",
    "v": "v_vs_b",
    "z": "z_vs_s",
    "dʒ": "j_vs_y",
}
TIP_S_CLUSTER = "s_cluster_e"


def is_near_miss(expected: str, heard: str) -> bool:
    if expected.rstrip("ː") == heard.rstrip("ː"):
        return True
    return frozenset((expected, heard)) in NEAR_VOWELS


def _starts_s_cluster(expected: list[tuple[str, int]], e_idx: int) -> bool:
    phone, word = expected[e_idx]
    first_of_word = e_idx == 0 or expected[e_idx - 1][1] != word
    nxt = expected[e_idx + 1] if e_idx + 1 < len(expected) else None
    return phone == "s" and first_of_word and nxt is not None and nxt[1] == word and not is_vowel(nxt[0])


def strict_swap(expected: str, heard: str, confidence: float | None) -> str:
    return "close" if is_near_miss(expected, heard) or (confidence or 0) >= CLOSE_SCORE else "wrong"


def grade_swap(expected: str, heard: str, gop: float | None, confidence: float | None) -> str:
    if (expected, heard) in SPELLING_VARIANTS:
        return "ok"
    if gop is None:
        return strict_swap(expected, heard, confidence)
    if gop >= GOP_SWAP_OK:
        return "ok"
    if (expected, heard) in LESSON_MISTAKES:
        return "close" if is_near_miss(expected, heard) else "wrong"
    return "wrong" if gop < GOP_SWAP_WRONG else "close"


def _is_off(op: dict) -> bool:
    if op["status"] == "ok":
        return False
    if op["status"] == "wrong":
        return (op["expected"], op["heard"]) not in SPELLING_VARIANTS
    gop = op.get("gop")
    return gop is None or gop < GOP_MISSING_OK


def broken_words(expected: list[tuple[str, int]], ops: list[dict]) -> set[int]:
    off: dict[int, list[bool]] = {}
    for op in ops:
        if op["e_idx"] is not None:
            off.setdefault(expected[op["e_idx"]][1], []).append(_is_off(op))
    return {w for w, flags in off.items() if sum(flags) / len(flags) >= WORD_CHECK}


def _score(items: list[dict], n_expected: int) -> float:
    if n_expected == 0:
        return 0.0
    total = sum(CREDIT[p["status"]] for p in items if p["status"] != "extra")
    total -= EXTRA_PENALTY * sum(p["status"] == "extra" for p in items)
    return round(max(0.0, min(1.0, total / n_expected)), 2)


def build_response(
    target_text: str,
    l1: str,
    words: list[str],
    expected: list[tuple[str, int]],
    ops: list[dict],
) -> dict:
    broken = broken_words(expected, ops)
    phonemes = []
    for k, op in enumerate(ops):
        status, score, heard = op["status"], op.get("score"), op["heard"]
        gop = op.get("gop")
        tip = None

        if status == "extra":
            nxt = next((o["e_idx"] for o in ops[k + 1:] if o["e_idx"] is not None), None)
            prev = next((o["e_idx"] for o in reversed(ops[:k]) if o["e_idx"] is not None), None)
            word_index = expected[nxt][1] if nxt is not None else expected[prev][1] if prev is not None else 0
            if nxt is not None and is_vowel(op["heard"]) and _starts_s_cluster(expected, nxt):
                tip = TIP_S_CLUSTER
            score = None
        else:
            word_index = expected[op["e_idx"]][1]
            if word_index in broken:
                if status == "wrong":
                    status = strict_swap(op["expected"], heard, score)
            elif status == "wrong":
                status = grade_swap(op["expected"], heard, gop, score)
                if status == "ok" and op.get("fa_prob") is not None:
                    score = max(score or 0.0, op["fa_prob"])
            elif status == "missing" and gop is not None and gop >= GOP_MISSING_OK:
                status, heard, score = "ok", op["expected"], op.get("fa_prob")
            if status != "ok":
                tip = TIP_BY_EXPECTED.get(op["expected"])

        phonemes.append({
            "expected": op["expected"],
            "heard": heard,
            "status": status,
            "score": None if score is None else round(float(score), 2),
            "word_index": word_index,
            "tip_id": tip,
        })

    word_scores = [
        {
            "text": w,
            "score": _score(
                [p for p in phonemes if p["word_index"] == wi],
                sum(1 for _, x in expected if x == wi),
            ),
        }
        for wi, w in enumerate(words)
    ]

    return {
        "target_text": target_text,
        "l1": l1,
        "words": word_scores,
        "phonemes": phonemes,
        "overall": _score(phonemes, len(expected)),
    }
