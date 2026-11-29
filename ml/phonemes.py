"""Shared ARPAbet -> IPA mapping.

Datasets such as L2-ARCTIC and speechocean762 label sounds in ARPAbet ("DH", "IH1"),
while the speech model and the backend use espeak-style IPA ("ð", "ɪ"). Convert with
arpabet_to_ipa() so everything is compared in the model's own symbols.
"""

import re

# Vowels whose IPA depends on stress. Key: base ARPAbet symbol -> (stressed, unstressed).
_STRESS_DEPENDENT = {
    "AH": ("ʌ", "ə"),
    "ER": ("ɜː", "ɚ"),
}

ARPABET_TO_IPA = {
    # Vowels
    "AA": "ɑː",
    "AE": "æ",
    "AO": "ɔː",
    "AW": "aʊ",
    "AY": "aɪ",
    "EH": "ɛ",
    "EY": "eɪ",
    "IH": "ɪ",
    "IY": "iː",
    "OW": "oʊ",
    "OY": "ɔɪ",
    "UH": "ʊ",
    "UW": "uː",
    # Consonants
    "B": "b",
    "CH": "tʃ",
    "D": "d",
    "DH": "ð",
    "F": "f",
    "G": "ɡ",
    "HH": "h",
    "JH": "dʒ",
    "K": "k",
    "L": "l",
    "M": "m",
    "N": "n",
    "NG": "ŋ",
    "P": "p",
    "R": "ɹ",
    "S": "s",
    "SH": "ʃ",
    "T": "t",
    "TH": "θ",
    "V": "v",
    "W": "w",
    "Y": "j",
    "Z": "z",
    "ZH": "ʒ",
}

VOWELS = set(_STRESS_DEPENDENT) | {
    "AA", "AE", "AO", "AW", "AY", "EH", "EY", "IH", "IY", "OW", "OY", "UH", "UW",
}

_SPLIT = re.compile(r"^([A-Z]+)([012])?$")


def split_stress(phone: str) -> tuple[str, int | None]:
    """'IH1' -> ('IH', 1); 'DH' -> ('DH', None)."""
    m = _SPLIT.match(phone.upper())
    if not m:
        raise ValueError(f"Not an ARPAbet phone: {phone!r}")
    base, digit = m.groups()
    return base, None if digit is None else int(digit)


def arpabet_to_ipa(phone: str, stress: int | None = None) -> str:
    """Convert one ARPAbet phone to IPA.

    `stress` overrides the digit on the phone (1 or 2 = stressed, 0 = unstressed). It only
    changes AH (ʌ vs ə) and ER (ɜː vs ɚ).
    """
    base, digit = split_stress(phone)
    s = stress if stress is not None else digit
    if base in _STRESS_DEPENDENT:
        stressed, unstressed = _STRESS_DEPENDENT[base]
        return stressed if s in (1, 2) else unstressed
    try:
        return ARPABET_TO_IPA[base]
    except KeyError:
        raise ValueError(f"Unknown ARPAbet phone: {phone!r}") from None


def is_vowel(phone: str) -> bool:
    return split_stress(phone)[0] in VOWELS
