INDEL = 2
SUB_SAME_CLASS = 2
SUB_CROSS_CLASS = 3  # prefer vowel↔vowel / consonant↔consonant swaps

_VOWEL_CHARS = set("aeiouæɑɒɔəɚɛɜɪʊʌɐᵻ")


def is_vowel(p: str) -> bool:
    return bool(p) and p[0] in _VOWEL_CHARS


def sub_cost(e: str, h: str) -> int:
    if e == h:
        return 0
    return SUB_SAME_CLASS if is_vowel(e) == is_vowel(h) else SUB_CROSS_CLASS


def align(expected: list[str], heard: list[str]) -> list[dict]:
    n, m = len(expected), len(heard)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        dp[i][0] = i * INDEL
    for j in range(1, m + 1):
        dp[0][j] = j * INDEL
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            dp[i][j] = min(
                dp[i - 1][j - 1] + sub_cost(expected[i - 1], heard[j - 1]),
                dp[i - 1][j] + INDEL,
                dp[i][j - 1] + INDEL,
            )

    ops = []
    i, j = n, m
    while i > 0 or j > 0:
        if i > 0 and j > 0 and dp[i][j] == dp[i - 1][j - 1] + sub_cost(expected[i - 1], heard[j - 1]):
            e, h = expected[i - 1], heard[j - 1]
            ops.append({"expected": e, "heard": h, "status": "ok" if e == h else "wrong",
                        "e_idx": i - 1, "h_idx": j - 1})
            i, j = i - 1, j - 1
        elif i > 0 and dp[i][j] == dp[i - 1][j] + INDEL:
            ops.append({"expected": expected[i - 1], "heard": None, "status": "missing",
                        "e_idx": i - 1, "h_idx": None})
            i -= 1
        else:
            ops.append({"expected": None, "heard": heard[j - 1], "status": "extra",
                        "e_idx": None, "h_idx": j - 1})
            j -= 1
    return ops[::-1]
