from align import is_vowel

# TODO: calibrate against speechocean762
CLOSE_SCORE = 0.25
CREDIT = {"ok": 1.0, "close": 0.6, "wrong": 0.0, "missing": 0.0}
EXTRA_PENALTY = 0.5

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
    phonemes = []
    for k, op in enumerate(ops):
        status, score = op["status"], op.get("score")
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
            if status == "wrong" and (is_near_miss(op["expected"], op["heard"]) or (score or 0) >= CLOSE_SCORE):
                status = "close"
            if status != "ok":
                tip = TIP_BY_EXPECTED.get(op["expected"])

        phonemes.append({
            "expected": op["expected"],
            "heard": op["heard"],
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
