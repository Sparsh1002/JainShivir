# Records a short Hindi and English line with every Mithi voice, scores clarity, picks one woman and one man.
# Prefer voices that stay clear in both languages; English is weighted slightly higher in the overall score.
#   $env:VOICE_DIR = "C:\\path\\to\\voice"
#   python voice\pick_voices.py
# Writes VOICE_DIR/mithi/voices.json and sample WAVs under VOICE_DIR/mithi/samples/.
# After recording, run voice\listen_samples.py (TinyASR) to confirm intelligibility before shipping.
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

LINES = {
    "hi": "आज का पाठ अहिंसा और सत्य के बारे में है। जय जिनेन्द्र।",
    "en": "Today we learn about ahimsa and truth. Jai Jinendra.",
}
WOMEN = ("charvi", "ahana", "vaidehi", "malini", "jahnavi")
MEN = ("satvik", "anirban", "nakul", "vasant", "siddhant")
# Current shipping pick (reconfirmed via TinyASR on the sample WAVs).
DEFAULT_CHOSEN = {"woman": "malini", "man": "satvik"}


def score(wave: np.ndarray, rate: int) -> float:
    """Higher is clearer and more pleasant: stable loudness, few harsh peaks, enough mid speech energy."""
    if wave.size < rate // 5:
        return -1e9
    wave = wave.astype(np.float32)
    peak = float(np.max(np.abs(wave))) or 1e-6
    rms = float(np.sqrt(np.mean(wave * wave))) or 1e-6
    # Prefer voices that fill the level without digital clipping.
    level = min(rms / 0.08, 1.2) - max(0.0, peak - 0.95) * 4
    # Spectral flatness of |FFT|: lower flatness (more tonal speech) scores better than noise-like delivery.
    frame = wave[: rate * 2]
    spectrum = np.abs(np.fft.rfft(frame * np.hanning(len(frame)))) + 1e-12
    log_mean = float(np.mean(np.log(spectrum)))
    flat = float(np.exp(log_mean) / np.mean(spectrum))
    tonal = 1.0 - min(1.0, flat * 8)
    # Mid-band energy (roughly 300 Hz–3.4 kHz) should carry most of the voice.
    freqs = np.fft.rfftfreq(len(frame), 1 / rate)
    band = (freqs >= 300) & (freqs <= 3400)
    mid = float(np.sum(spectrum[band]) / np.sum(spectrum))
    # Penalize long interior silence (choppy reading).
    step = rate // 50
    loud = np.array([np.sqrt(np.mean(wave[i : i + step] ** 2)) > 0.015 for i in range(0, len(wave) - step, step)])
    gaps = 0
    run = 0
    for on in loud:
        if on:
            if run >= 8:
                gaps += 1
            run = 0
        else:
            run += 1
    return level * 0.45 + tonal * 0.3 + mid * 0.35 - gaps * 0.08


def main():
    root = Path(os.environ["VOICE_DIR"])
    mithi_dir = root / "mithi"
    sys.path.insert(0, str(mithi_dir))
    from run import Mithi

    import torch

    torch.set_num_threads(int(os.environ.get("VOICE_THREADS", "4")))
    tts = Mithi(device=os.environ.get("VOICE_DEVICE", "cpu"))
    out = mithi_dir / "samples"
    out.mkdir(parents=True, exist_ok=True)
    ranks = {"woman": [], "man": []}
    detail: dict[str, dict[str, float]] = {}
    for gender, names in (("woman", WOMEN), ("man", MEN)):
        for voice in names:
            scores: dict[str, float] = {}
            for lang, text in LINES.items():
                audio = np.asarray(tts.synthesize(text, lang=lang, voice=voice), dtype=np.float32)
                path = out / f"{voice}-{lang}.wav"
                sf.write(path, audio, 24_000)
                scores[lang] = score(audio, 24_000)
            # Slight English bias — Hindi is already strong for most Mithi voices.
            overall = 0.45 * scores["hi"] + 0.55 * scores["en"]
            ranks[gender].append((overall, voice))
            detail[voice] = {**scores, "overall": overall}
            print(f"{voice}: hi={scores['hi']:.3f} en={scores['en']:.3f} overall={overall:.3f}", flush=True)
    chosen = {
        "woman": max(ranks["woman"])[1],
        "man": max(ranks["man"])[1],
        "scores": detail,
        "default_ship": DEFAULT_CHOSEN,
    }
    (mithi_dir / "voices.json").write_text(json.dumps(chosen, indent=2) + "\n", encoding="utf-8")
    print(f"Chose woman={chosen['woman']}, man={chosen['man']}", flush=True)
    print(f"Ship defaults woman={DEFAULT_CHOSEN['woman']}, man={DEFAULT_CHOSEN['man']}", flush=True)


if __name__ == "__main__":
    main()
