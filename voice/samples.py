# Makes the four short voice samples that keep the live voice steady: woman and man, in Hindi and English. Run it once, after convert.py.
#   $env:VOICE_DIR = "C:\\path\\to\\voice"
#   env\Scripts\python.exe voice\samples.py
# The live voice reads every sentence as if it followed its sample, so it keeps the same voice and pitch. Each sample is the best of 12
# takes: the one closest to the app's own recordings. It is stored in VOICE_DIR/fast as before-<name>-<language>.npy, not as sound but as
# the vectors the model heard. Restart serve.py afterwards. Another folder as an argument stores them there, to try it out.
import gc, sys
from pathlib import Path

import numpy as np
import soundfile
import torch
import torchaudio
from transformers import AutoFeatureExtractor, WavLMForXVector

from pitch import RATE as LOW, pitch
from quick import FAST, HERE, RATE, Line, Quick

RECORDINGS = Path(__file__).resolve().parents[1] / "frontend" / "public" / "audio" / "v5"
VOICES = {"woman": "Vaidehi", "man": "Siddhant"}
SENTENCES = {"hi": "जैन धर्म हमें सबके साथ प्रेम से रहना सिखाता है।", "en": "Jain Dharma teaches us to live gently with everyone."}
TAKES, COMPARED = 12, 40


def make_takes():
    """[(who, name, lang, sound, vectors)]"""
    engine = Quick()
    engine.before = {}  # a sample must not lean on an older one
    made = []
    for who, name in VOICES.items():
        for lang, text in SENTENCES.items():
            parts = [[] for _ in range(TAKES)]
            lines = [Line(text, lang, name, lambda sound, last, i=i: parts[i].append(sound)) for i in range(TAKES)]
            for i, line in enumerate(lines):
                engine.waiting.put((i, i, line))
            while not engine.waiting.empty():
                engine.make(engine.waiting.get()[-1])
            for line, part in zip(lines, parts):
                if line.whole:
                    vectors = np.concatenate([engine.prompt(line), np.stack(line.fed), engine.close[None]])
                    made.append((who, name, lang, np.concatenate(part), vectors.astype(np.float32)))
    return made


def main():
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else FAST
    target.mkdir(parents=True, exist_ok=True)
    takes = make_takes()
    gc.collect()  # the voice model leaves the memory before the next one comes
    prepare = AutoFeatureExtractor.from_pretrained(str(HERE / "same"))
    model = WavLMForXVector.from_pretrained(str(HERE / "same")).eval()

    def measure(sound, rate):
        """Who it sounds like, and its pitch in semitones."""
        wave = torchaudio.functional.resample(torch.tensor(np.asarray(sound, np.float32)), rate, LOW).numpy()
        loud = np.flatnonzero(np.abs(wave) > 0.01)
        wave = wave[loud[0]:loud[-1] + 1]
        with torch.inference_mode():
            found = model(**prepare([np.resize(wave, 5 * LOW)], sampling_rate=LOW, return_tensors="pt")).embeddings[0]
        return torch.nn.functional.normalize(found.float(), dim=-1).numpy(), pitch(wave)

    for who, name in VOICES.items():
        files = sorted((RECORDINGS / who).glob("*.mp3"))
        known = [measure(*soundfile.read(path)) for path in files[::max(1, len(files) // COMPARED)]]
        usual = np.mean([found for found, _ in known], 0)
        usual, tone = usual / np.linalg.norm(usual), np.median([tone for _, tone in known])
        for lang in SENTENCES:
            measured = [(*measure(sound, RATE), vectors) for one, _, spoken, sound, vectors in takes if (one, spoken) == (who, lang)]
            found, height, vectors = max(measured, key=lambda take: take[0] @ usual - 0.03 * abs(take[1] - tone))
            np.save(target / f"before-{name}-{lang}.npy", vectors)
            print(f"{who} {lang}: likeness {found @ usual:.3f}, pitch {height - tone:+.1f} semitones from the recordings", flush=True)


main()
