# The pitch of a voice. The checks of the recordings and samples.py use it.
import numpy as np

RATE = 16_000


def pitch(wave):
    """The middle pitch of the voiced parts, in semitones."""
    found = []
    for start in range(0, len(wave) - 800, 320):
        part = wave[start:start + 800] - wave[start:start + 800].mean()
        if np.sqrt((part ** 2).mean()) < 0.02:
            continue
        same = np.fft.irfft(np.abs(np.fft.rfft(part, 2048)) ** 2)[:240]
        lag = 40 + int(same[40:229].argmax())  # 70 to 400 Hz
        if same[lag] > 0.45 * same[0]:
            found.append(12 * np.log2(RATE / lag))
    return float(np.median(found)) if found else 0.0
