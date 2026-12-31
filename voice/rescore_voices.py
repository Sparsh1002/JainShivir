# Re-score existing Mithi sample WAVs with separate Hindi / English scores.
# English is weighted higher in the overall pick (user complaint: weak English).
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import soundfile as sf

samples = Path(r"C:\Users\SparshLodha\JainShivirVoice\mithi\samples")
out_json = Path(r"C:\Users\SparshLodha\JainShivirVoice\mithi\voices.json")

WOMEN = ["charvi", "ahana", "vaidehi", "malini", "jahnavi"]
MEN = ["satvik", "anirban", "nakul", "vasant", "siddhant"]


def score(wave: np.ndarray, rate: int) -> float:
    wave = wave.astype(np.float32)
    if wave.size < rate // 5:
        return -1e9
    peak = float(np.max(np.abs(wave))) or 1e-6
    rms = float(np.sqrt(np.mean(wave * wave))) or 1e-6
    level = min(rms / 0.08, 1.2) - max(0.0, peak - 0.95) * 4
    frame = wave[: rate * 2]
    spectrum = np.abs(np.fft.rfft(frame * np.hanning(len(frame)))) + 1e-12
    log_mean = float(np.mean(np.log(spectrum)))
    flat = float(np.exp(log_mean) / np.mean(spectrum))
    tonal = 1.0 - min(1.0, flat * 8)
    freqs = np.fft.rfftfreq(len(frame), 1 / rate)
    band = (freqs >= 300) & (freqs <= 3400)
    mid = float(np.sum(spectrum[band]) / np.sum(spectrum))
    step = rate // 50
    loud = np.array([
        np.sqrt(np.mean(wave[i : i + step] ** 2)) > 0.015
        for i in range(0, len(wave) - step, step)
    ])
    gaps = 0
    run = 0
    for on in loud:
        if on:
            if run >= 8:
                gaps += 1
            run = 0
        else:
            run += 1
    speech_frac = float(np.mean(loud)) if loud.size else 0.0
    return level * 0.35 + tonal * 0.25 + mid * 0.25 + speech_frac * 0.15 - gaps * 0.08


def main() -> None:
    rows: list[tuple[str, str, float, float, float]] = []
    for gender, names in (("woman", WOMEN), ("man", MEN)):
        for voice in names:
            hi, sr = sf.read(samples / f"{voice}-hi.wav", dtype="float32")
            en, _ = sf.read(samples / f"{voice}-en.wav", dtype="float32")
            sh, se = score(hi, sr), score(en, sr)
            overall = 0.45 * sh + 0.55 * se
            rows.append((gender, voice, sh, se, overall))

    print("gender voice      hi_score en_score overall")
    for gender, voice, sh, se, overall in rows:
        print(f"{gender:6} {voice:10} {sh:7.3f} {se:7.3f} {overall:7.3f}")

    chosen: dict[str, str] = {}
    for gender in ("woman", "man"):
        best = max((r for r in rows if r[0] == gender), key=lambda r: r[4])
        chosen[gender] = best[1]
        print(f"BEST {gender}: {best[1]} (hi={best[2]:.3f} en={best[3]:.3f} overall={best[4]:.3f})")

    print("\nEnglish-only ranks:")
    for gender in ("woman", "man"):
        ranked = sorted((r for r in rows if r[0] == gender), key=lambda r: -r[3])
        print(gender, "->", ", ".join(f"{v}({se:.3f})" for _, v, _, se, _ in ranked))

    print("\nHindi-only ranks:")
    for gender in ("woman", "man"):
        ranked = sorted((r for r in rows if r[0] == gender), key=lambda r: -r[2])
        print(gender, "->", ", ".join(f"{v}({sh:.3f})" for _, v, sh, _, _ in ranked))

    detail = {
        "woman": chosen["woman"],
        "man": chosen["man"],
        "method": "rescore_existing_samples_en_weighted_0.55",
        "scores": {
            f"{g}:{v}": {"hi": round(sh, 3), "en": round(se, 3), "overall": round(ov, 3)}
            for g, v, sh, se, ov in rows
        },
    }
    out_json.write_text(json.dumps(detail, indent=2) + "\n", encoding="utf-8")
    print(f"\nWrote {out_json}")


if __name__ == "__main__":
    main()
