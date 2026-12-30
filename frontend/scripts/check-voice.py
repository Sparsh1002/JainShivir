# Listens to recordings with TinyASR and scores how much of each sentence can be understood.
#   python check-voice.py jobs.json takes_folder scores.json
import json, os, sys, unicodedata
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "voice"))
from tiny import Tiny  # noqa: E402

HERE = Path(os.environ["VOICE_DIR"])
ALIKE = (("ी", "ि"), ("ू", "ु"), ("ण", "न"), ("म्", "ं"), ("न्त", "ंत"), ("न्द", "ंद"), ("ङ्", "ं"), ("ञ्", "ं"), ("ऽ", ""), ("ये", "ए"), ("श", "स"), ("ष", "स"))


def plain(text):
    text = unicodedata.normalize("NFD", text.lower()).replace("\u093c", "").replace("ँ", "ं")
    for a, b in ALIKE:
        text = text.replace(a, b)
    return "".join(c for c in text if unicodedata.category(c)[0] in "LMN")


def near(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for k, y in enumerate(b, 1):
            last, row[k] = row[k], min(row[k] + 1, row[k - 1] + 1, last + (x != y))
    return 1 - row[-1] / max(len(a), len(b), 1)


def gap(wave):
    loud = np.flatnonzero(np.abs(wave) > 0.015)
    return float(np.diff(loud).max() / 16_000) if len(loud) > 1 else 9.0


def main():
    jobs = json.load(open(sys.argv[1], encoding="utf-8"))
    takes, score_file = sys.argv[2], sys.argv[3]
    known = json.load(open(score_file, encoding="utf-8")) if os.path.exists(score_file) else {}
    ear = Tiny(HERE / "tinyasr", threads=int(os.environ.get("LISTEN_THREADS", "2")))
    for job in jobs:
        if job["id"] in known:
            continue
        wave, rate = sf.read(f"{takes}/{job['id']}.wav", dtype="float32")
        if rate != 16_000:
            # Linear resample is enough for a clarity score.
            n = int(round(len(wave) * 16_000 / rate))
            wave = np.interp(np.linspace(0, len(wave) - 1, n), np.arange(len(wave)), wave).astype(np.float32)
        language = "hi" if job.get("lang") == "hi" else "en"
        heard = ear.write(wave, language, len(wave) / 16_000)
        want, got = plain(job.get("say") or job["text"]), plain(heard)
        match = [near(want, got)]
        pace = len(want) / max(len(wave) / 16_000, 0.2)
        known[job["id"]] = {
            "match": match,
            "score": match[0],
            "pace": pace,
            "gap": gap(wave),
            "heard": [heard],
        }
        print(f"{job['id']}: {match[0]:.3f}  {heard[:60]}", flush=True)
    json.dump(known, open(score_file, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


main()
