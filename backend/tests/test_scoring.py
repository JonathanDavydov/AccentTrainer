import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from align import align  # noqa: E402
from scoring import build_response  # noqa: E402


def run(words, expected_by_word, heard, scores=None):
    expected = [(p, wi) for wi, phones in enumerate(expected_by_word) for p in phones]
    ops = align([p for p, _ in expected], heard)
    for op in ops:
        op["score"] = (scores or {}).get(op["expected"], 0.9 if op["status"] == "ok" else 0.05)
    return build_response(" ".join(words), "spanish", words, expected, ops)


def statuses(r):
    return [(p["expected"], p["heard"], p["status"], p["tip_id"]) for p in r["phonemes"]]


def test_all_correct_scores_one():
    r = run(["this"], [["ð", "ɪ", "s"]], ["ð", "ɪ", "s"])
    assert [p["status"] for p in r["phonemes"]] == ["ok", "ok", "ok"]
    assert r["overall"] == 1.0
    assert r["words"] == [{"text": "this", "score": 1.0}]


def test_dis_chip():
    r = run(["this", "ship"], [["ð", "ɪ", "s"], ["ʃ", "ɪ", "p"]], ["d", "i", "s", "tʃ", "i", "p"])
    assert statuses(r) == [
        ("ð", "d", "wrong", "th_voiced"),
        ("ɪ", "i", "close", "short_i"),
        ("s", "s", "ok", None),
        ("ʃ", "tʃ", "wrong", "sh_vs_ch"),
        ("ɪ", "i", "close", "short_i"),
        ("p", "p", "ok", None),
    ]
    assert [p["word_index"] for p in r["phonemes"]] == [0, 0, 0, 1, 1, 1]
    assert r["overall"] == round((0.6 + 1 + 0.6 + 1) / 6, 2)


def test_high_confidence_wrong_becomes_close():
    r = run(["vote"], [["v", "oʊ", "t"]], ["b", "oʊ", "t"], scores={"v": 0.4})
    assert r["phonemes"][0]["status"] == "close"
    assert r["phonemes"][0]["tip_id"] == "v_vs_b"


def test_eschool_extra_vowel_gets_s_cluster_tip():
    r = run(["school"], [["s", "k", "uː", "l"]], ["ɛ", "s", "k", "uː", "l"])
    first = r["phonemes"][0]
    assert (first["expected"], first["heard"], first["status"], first["tip_id"]) == (None, "ɛ", "extra", "s_cluster_e")
    assert first["word_index"] == 0 and first["score"] is None
    assert r["overall"] == round((4 - 0.5) / 4, 2)


def test_missing_sound():
    r = run(["this"], [["ð", "ɪ", "s"]], ["ð", "ɪ"])
    assert r["phonemes"][-1]["status"] == "missing"
    assert r["phonemes"][-1]["heard"] is None


def test_vowel_swaps_for_vowel_not_consonant():
    r = run(["this"], [["ð", "ɪ", "s"]], ["ð", "ə"])
    assert [(p["expected"], p["heard"], p["status"]) for p in r["phonemes"]] == [
        ("ð", "ð", "ok"),
        ("ɪ", "ə", "wrong"),
        ("s", None, "missing"),
    ]


def test_nothing_heard_scores_zero():
    r = run(["this"], [["ð", "ɪ", "s"]], [])
    assert all(p["status"] == "missing" for p in r["phonemes"])
    assert r["overall"] == 0.0
