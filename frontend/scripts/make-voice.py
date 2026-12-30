# Records sentences with Mithi v1 Edge. make-voice.mjs runs this.
#   python make-voice.py jobs.json out_folder
#   jobs.json: [{"id": "...", "text": "...", "lang": "hi", "voice": "ahana"}]
import json, os, sys, time, wave
from pathlib import Path

import numpy as np

RATE = 24_000


def main():
    source, folder = sys.argv[1:3]
    root = Path(os.environ["VOICE_DIR"])
    mithi_dir = root / "mithi"
    sys.path.insert(0, str(mithi_dir))
    from run import Mithi

    import torch

    torch.set_num_threads(int(os.environ.get("VOICE_THREADS", "4")))
    tts = Mithi(device=os.environ.get("VOICE_DEVICE", "cpu"))

    jobs = [j for j in json.load(open(source, encoding="utf-8")) if not os.path.exists(f"{folder}/{j['id']}.wav")]
    os.makedirs(folder, exist_ok=True)
    for j in jobs:
        if j["text"].rstrip("!") == "Jai Jinendra":
            j["text"], j["lang"] = "जय जिनेन्द्र!", "hi"
    print(f"{len(jobs)} takes", flush=True)
    began = time.time()
    for at, j in enumerate(jobs, 1):
        audio = np.asarray(tts.synthesize(j["text"], lang=j["lang"], voice=j["voice"]), dtype=np.float32)
        with wave.open(f"{folder}/{j['id']}.wav", "wb") as f:
            f.setnchannels(1), f.setsampwidth(2), f.setframerate(RATE)
            f.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
        print(f"{at}/{len(jobs)}  {time.time() - began:.0f} s", flush=True)


main()
