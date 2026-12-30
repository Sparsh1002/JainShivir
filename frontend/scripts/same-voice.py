# Measures how much each take sounds like the same person, so one speaker reads everything. make-voice.mjs runs this.
#   python same-voice.py takes_folder likeness.json
# Takes are named "woman-..." or "man-...". For each one it writes how close it is to that speaker's usual voice (1 is the same)
# and how far its pitch is from their usual pitch, in semitones.
import json, os, sys
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torchaudio
from transformers import AutoFeatureExtractor, WavLMForXVector

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "voice"))
from pitch import pitch  # noqa: E402

HERE = Path(os.environ["VOICE_DIR"])
DEV = "xpu" if torch.xpu.is_available() else "cuda" if torch.cuda.is_available() else "cpu"
RATE = 16_000
folder, target = Path(sys.argv[1]), sys.argv[2]
store = HERE / "voiceprints.npz"
known = dict(np.load(store)) if store.exists() else {}

names = sorted(path.stem for path in folder.glob("*.wav"))
fresh = [name for name in names if name not in known]
if fresh:
    print(f"comparing {len(fresh)} voices on {DEV}", flush=True)
    prepare = AutoFeatureExtractor.from_pretrained(str(HERE / "same"))
    model = WavLMForXVector.from_pretrained(str(HERE / "same")).to(DEV).eval()
    # Every clip is repeated or cut to the same length. Three seconds are enough to know a voice, and equal lengths are much faster.
    length, tones, clips = 5 * RATE, [], []
    for name in fresh:
        wave, rate = sf.read(folder / f"{name}.wav", dtype="float32")
        wave = torchaudio.functional.resample(torch.tensor(wave), rate, RATE).numpy()
        loud = np.flatnonzero(np.abs(wave) > 0.01)
        wave = wave[loud[0]:loud[-1] + 1] if len(loud) else wave
        tones.append(pitch(wave))
        clips.append(np.resize(wave, length))
    size = 8
    for start in range(0, len(clips), size):
        part = clips[start:start + size]
        batch = prepare(part + [part[0]] * (size - len(part)), sampling_rate=RATE, return_tensors="pt").to(DEV)
        with torch.inference_mode():
            prints = torch.nn.functional.normalize(model(**batch).embeddings.float(), dim=-1).cpu().numpy()
        for name, found, tone in zip(fresh[start:start + size], prints, tones[start:start + size]):
            known[name] = np.append(found, tone).astype("float32")
        if start % 400 == 0:
            print(f"{start} of {len(clips)}", flush=True)
    np.savez(store, **known)

result = {}
for who in ("woman", "man"):
    mine = [name for name in names if name.startswith(f"{who}-")]
    if not mine:
        continue
    rows = np.stack([known[name] for name in mine])
    prints, tones = rows[:, :-1], rows[:, -1]
    middle = prints.mean(0)
    # A second pass without the odd ones gives a cleaner middle.
    near = prints @ (middle / np.linalg.norm(middle))
    middle = prints[near >= np.median(near)].mean(0)
    near, usual = prints @ (middle / np.linalg.norm(middle)), np.median(tones[tones > 0])
    for name, like, tone in zip(mine, near, tones):
        result[name] = {"like": round(float(like), 4), "tone": round(float(abs(tone - usual)) if tone else 6.0, 2)}
json.dump(result, open(target, "w"), indent=1)
