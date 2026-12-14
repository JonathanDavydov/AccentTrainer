import numpy as np


def forced_align(log_probs: np.ndarray, tokens: list[int], blank: int) -> list[list[int]] | None:
    """CTC Viterbi alignment of the expected tokens: the frames each one occupies, or None if it can't fit."""
    T, L = log_probs.shape[0], len(tokens)
    if L == 0:
        return []
    ext = np.array([blank] + [x for t in tokens for x in (t, blank)])
    S = len(ext)
    can_skip = np.zeros(S, dtype=bool)
    can_skip[2:] = (ext[2:] != blank) & (ext[2:] != ext[:-2])

    NEG = -1e30
    dp = np.full((T, S), NEG)
    back = np.zeros((T, S), dtype=np.int8)
    dp[0, 0] = log_probs[0, ext[0]]
    if S > 1:
        dp[0, 1] = log_probs[0, ext[1]]
    for t in range(1, T):
        prev = dp[t - 1]
        step = np.concatenate(([NEG], prev[:-1]))
        skip = np.where(can_skip, np.concatenate(([NEG, NEG], prev[:-2])), NEG)
        choices = np.stack([prev, step, skip])
        back[t] = choices.argmax(axis=0)
        dp[t] = choices.max(axis=0) + log_probs[t, ext]
    end = S - 1 if S == 1 or dp[T - 1, S - 1] >= dp[T - 1, S - 2] else S - 2
    if dp[T - 1, end] <= NEG / 2:
        return None
    frames: list[list[int]] = [[] for _ in range(L)]
    s = end
    for t in range(T - 1, -1, -1):
        if s % 2 == 1:
            frames[s // 2].append(t)
        s -= int(back[t, s])
        if s < 0:
            return None
    return [sorted(f) for f in frames]


def goodness(log_probs: np.ndarray, tokens: list[int], blank: int) -> list[tuple[float, float] | None]:
    """Per expected token: (mean p(token), mean log p(token) - log p(best non-blank)) over its aligned frames."""
    frames = forced_align(log_probs, tokens, blank)
    if frames is None:
        return [None] * len(tokens)
    no_blank = log_probs.copy()
    no_blank[:, blank] = -np.inf
    best = no_blank.max(axis=1)
    out = []
    for token, f in zip(tokens, frames):
        if not f:
            out.append(None)
            continue
        lp = log_probs[f, token]
        out.append((float(np.exp(lp).mean()), float((lp - best[f]).mean())))
    return out
