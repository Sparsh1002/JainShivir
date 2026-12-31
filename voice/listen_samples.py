# Transcribe English/Hindi Mithi samples with TinyASR to judge intelligibility.
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf

VOICE = Path(r"C:\Users\SparshLodha\JainShivirVoice")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from voice.tiny import Tiny  # noqa: E402

samples = VOICE / "mithi" / "samples"
REF_EN = "today we learn about ahimsa and truth jai jinendra"
REF_HI_WORDS = ["पाठ", "अहिंसा", "सत्य", "जय", "जिनेन्द्र"]

WOMEN = ["charvi", "ahana", "vaidehi", "malini", "jahnavi"]
MEN = ["satvik", "anirban", "nakul", "vasant", "siddhant"]


def tokens(s: str) -> list[str]:
    return [t for t in "".join(ch.lower() if ch.isalnum() or ch.isspace() else " " for ch in s).split() if t]


def overlap(hyp: str, ref: str) -> float:
    a, b = set(tokens(hyp)), set(tokens(ref))
    if not b:
        return 0.0
    return len(a & b) / len(b)


def main() -> None:
    tiny = Tiny(str(VOICE / "tinyasr"), threads=2)
    print("voice lang hyp | overlap")
    for voice in WOMEN + MEN:
        for lang, pack, ref in (
            ("en", "en", REF_EN),
            ("hi", "hi", " ".join(REF_HI_WORDS)),
        ):
            wav, rate = sf.read(samples / f"{voice}-{lang}.wav", dtype="float32")
            if rate != 16_000:
                # crude resample to 16 kHz for TinyASR
                ratio = rate / 16_000
                n = int(len(wav) / ratio)
                idx = (np.arange(n) * ratio).astype(np.int64)
                pcm = wav[idx]
            else:
                pcm = wav
            text = tiny.write(pcm.astype(np.float32), pack, seconds=len(pcm) / 16_000)
            ov = overlap(text, ref if lang == "en" else " ".join(REF_HI_WORDS))
            print(f"{voice:10} {lang} {ov:5.2f} | {text!r}")


if __name__ == "__main__":
    main()
