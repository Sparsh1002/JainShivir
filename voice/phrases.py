# Short Jain phrases that people say in every language. Said on their own they are Hindi and are written in Devanagari.
# Inside an English sentence, such as "What does Jai Jinendra mean?", they stay as they are. test_phrases.py checks this.
import re, unicodedata
from difflib import SequenceMatcher

PHRASES = {
    "जय जिनेन्द्र": "jai jinendra", "जय महावीर": "jai mahavir", "मिच्छामि दुक्कडं": "michhami dukkadam", "खमत खामणा": "khamat khamna",
    "णमो अरिहंताणं": "namo arihantanam", "णमो सिद्धाणं": "namo siddhanam", "णमो आयरियाणं": "namo ayariyanam",
    "णमो उवज्झायाणं": "namo uvajjhayanam", "णमो लोए सव्व साहूणं": "namo loe savva sahunam", "एसो पंच णमोक्कारो": "eso panch namokkaro",
    "सव्व पावप्पणासणो": "savva pavappanasano", "मंगलाणं च सव्वेसिं": "mangalanam cha savvesim", "पढमं हवइ मंगलं": "padhamam havai mangalam",
}
# What people add to a greeting.
BESIDE = {"sadhu": "साधु", "sadhuji": "साधु जी", "guru": "गुरु", "guruji": "गुरु जी", "maharaj": "महाराज", "ji": "जी", "saheb": "साहेब", "sahib": "साहेब"}


def bare(word):
    return re.sub(r"[^a-z\u0900-\u0963]", "", unicodedata.normalize("NFC", word).lower())


LETTERS = dict(zip("कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह", "k kh g gh n ch chh j jh n t th d dh n t th d dh n p ph b bh m y r l v sh sh s h".split()))
VOWELS = dict(zip("अआइईउऊएऐओऔऋ", "a a i i u u e ai o au ri".split()))
SIGNS = dict(zip("ािीुूेैोौृ", "a i i u u e ai o au ri".split()))


def fold(word):
    """How a word sounds, in Latin letters. Spellings differ from person to person: Jay and Jai, Mahaveer and Mahavir."""
    said = ""
    for at, letter in enumerate(word):
        after = word[at + 1:at + 2]
        if letter in LETTERS:
            said += LETTERS[letter] + ("a" if after and after not in SIGNS and after != "्" else "")
        else:
            said += VOWELS.get(letter) or SIGNS.get(letter) or ("m" if letter in "ंँ" else letter if letter.isascii() else "")
    word = said
    for usual, one in (("ay", "ai"), ("aa", "a"), ("ee", "i"), ("oo", "u"), ("w", "v"), ("chh", "ch"), ("sh", "s")):
        word = word.replace(usual, one)
    return word


def alike(one, other):
    one, other = fold(one), fold(other)
    return SequenceMatcher(None, one, other, autojunk=False).ratio()


def match(words):
    """(How well they fit, the phrase that these words are, however they were spelled), or None."""
    joined, best = "".join(words), (0.0, None)
    # Nothing but a line of the Navkar begins like this, so the rest may be heard less clearly.
    navkar = len(words) > 1 and fold(words[0]) in ("namo", "ramo", "ramu", "jamo")
    for phrase, latin in PHRASES.items():
        for known in (phrase, latin):
            parts = known.split()
            if len(words) == len(parts):
                # Each word must resemble its own, so that "हे महावीर" does not become "जय महावीर".
                if min(alike(a, b) for a, b in zip(words, parts)) < (0.5 if not navkar else 0.62 if len(parts) == 2 else 0.3):
                    continue
                least = 0.7 if navkar else 0.78
            elif len(words) == 1 or (navkar or len(parts) > 2) and abs(len(words) - len(parts)) == 1:
                least = 0.75 if navkar else 0.88  # written together, or split in another place
            else:
                continue
            best = max(best, (alike(joined, "".join(parts)) - least, phrase), key=lambda one: one[0] if one[1] else 0.0)
    return best if best[1] else None


def settle(text, language):
    """Gives (text, language) with the phrases in their own spelling where the sentence is Hindi, or is nothing but such phrases."""
    words = text.split()
    plain = [bare(word) for word in words]
    out, others, found, at = [], 0, 0, 0
    while at < len(words):
        # The best fit wins, not the longest, so that the word after a phrase is never swallowed.
        fits = [(*fit, size) for size in range(1, min(5, len(words) - at) + 1) if all(plain[at:at + size]) and (fit := match(plain[at:at + size]))]
        if fits:
            _, phrase, size = max(fits)
            out.append(phrase + (re.search(r"[?!।,.]*$", words[at + size - 1])[0].replace(".", "।")))
            found, at = found + 1, at + size
        else:
            beside = found and BESIDE.get(plain[at])
            out.append(beside or words[at])
            others += not beside and bool(plain[at])
            at += 1
    if not found or language == "en" and others:
        return text, language
    return " ".join(out), "hi"
