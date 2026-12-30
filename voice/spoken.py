# How a text is read aloud. The live voice and the recordings both use it.
import os, re, sys, unicodedata

sys.path.insert(0, os.path.join(os.environ["VOICE_DIR"], "maya", "code"))
from maya3.text import normalise_text  # noqa: E402


def spoken(text, lang):
    """Numbers are spelled out. Everything else keeps its own spelling, dots under letters included."""
    text = unicodedata.normalize("NFC", text.replace("ऽ", ""))  # the avagraha only marks a dropped vowel
    text = re.sub(r" \(([^)]*)\)", r", \1,", text).replace(",,", ",").replace(",.", ".")  # brackets become short pauses
    if not re.search(r"\d", text):
        return text
    said = normalise_text(text, lang)
    for word in set(re.findall(r"\S*\u093c\S*", unicodedata.normalize("NFD", text))):
        said = said.replace(word.replace("\u093c", ""), word)
    return unicodedata.normalize("NFC", said.replace("अडतालीस", "अड़तालीस"))
