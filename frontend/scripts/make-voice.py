# Records sentences with Maya 2 Native. make-voice.mjs runs this.
#   python make-voice.py jobs.json out_folder [quick]
# "quick" uses the graphs from voice/convert.py, like the live voice.
#   jobs.json: [{"id": "...", "text": "...", "lang": "hi", "voice": "Vaidehi"}]
import json, os, sys, time, wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "voice"))
import numpy as np  # noqa: E402

RATE = 24_000


def main():
    source, folder = sys.argv[1:3]
    jobs = [j for j in json.load(open(source, encoding="utf-8")) if not os.path.exists(f"{folder}/{j['id']}.wav")]
    os.makedirs(folder, exist_ok=True)
    for j in jobs:
        if j["text"].rstrip("!") == "Jai Jinendra":  # a Hindi greeting, so it is read as Hindi
            j["text"], j["lang"] = "जय जिनेन्द्र!", "hi"
    jobs.sort(key=lambda j: len(j["text"]))  # similar lengths together waste the least
    if sys.argv[3:] == ["quick"]:
        from quick import Quick
        engine, batch = Quick(), 4  # as many as it makes at once
        speak = lambda lines: zip(*engine.speak(lines))
    else:
        from maya import Maya
        batch, speak = 16, Maya().speak
    print(f"{len(jobs)} takes", flush=True)
    began = time.time()
    for start in range(0, len(jobs), batch):
        group = jobs[start:start + batch]
        sounds, ended = speak([(j["text"], j["lang"], j["voice"]) for j in group])
        for j, sound, whole in zip(group, sounds, ended):
            with wave.open(f"{folder}/{j['id']}.wav", "wb") as f:
                f.setnchannels(1), f.setsampwidth(2), f.setframerate(RATE)
                f.writeframes((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes())
            if not whole:
                print("  no clean ending:", j["id"], j["text"][:50], flush=True)
        print(f"{start + len(group)}/{len(jobs)}  {time.time() - began:.0f} s", flush=True)


main()
