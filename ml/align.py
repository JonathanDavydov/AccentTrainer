"""Align expected vs. heard phoneme sequences (Levenshtein with backtrace)."""


def align(expected: list[str], heard: list[str]) -> list[dict]:
    n, m = len(expected), len(heard)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        dp[i][0] = i
    for j in range(1, m + 1):
        dp[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            sub = 0 if expected[i - 1] == heard[j - 1] else 1
            dp[i][j] = min(dp[i - 1][j - 1] + sub, dp[i - 1][j] + 1, dp[i][j - 1] + 1)

    ops = []
    i, j = n, m
    while i > 0 or j > 0:
        if i > 0 and j > 0 and dp[i][j] == dp[i - 1][j - 1] + (expected[i - 1] != heard[j - 1]):
            e, h = expected[i - 1], heard[j - 1]
            ops.append({"expected": e, "heard": h, "status": "ok" if e == h else "wrong"})
            i, j = i - 1, j - 1
        elif i > 0 and dp[i][j] == dp[i - 1][j] + 1:
            ops.append({"expected": expected[i - 1], "heard": None, "status": "missing"})
            i -= 1
        else:
            ops.append({"expected": None, "heard": heard[j - 1], "status": "extra"})
            j -= 1
    return ops[::-1]


if __name__ == "__main__":
    for op in align("ð ɪ s".split(), "z ɪ s".split()):
        print(op)
