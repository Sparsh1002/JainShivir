# Listens to recordings and scores how much of each sentence can be understood. make-voice.mjs runs this and keeps the best take.
# Scores that are already in the file stay there.
#   python check-voice.py jobs.json takes_folder scores.json
# Whisper hears everything. Maya Transcribe, which knows Hindi better, also hears the Hindi and the verses.
import json, os, sys, unicodedata
from pathlib import Path

os.environ.setdefault("TORCH_DISABLE_NATIVE_JIT", "1")
import numpy as np
import soundfile as sf
import torch
import torchaudio

HERE = Path(os.environ["VOICE_DIR"])
DEV = "xpu" if torch.xpu.is_available() else "cuda" if torch.cuda.is_available() else "cpu"
if DEV == "xpu":  # this step gives wrong counts on some Intel graphics
    on_chip = torch.Tensor.nonzero
    torch.Tensor.nonzero = lambda self, *a, **k: on_chip(self.cpu(), *a, **k).to(self.device)

ALIKE = (("ी", "ि"), ("ू", "ु"), ("ण", "न"), ("म्", "ं"), ("न्त", "ंत"), ("न्द", "ंद"), ("ङ्", "ं"), ("ञ्", "ं"), ("ऽ", ""), ("ये", "ए"), ("श", "स"), ("ष", "स"))


def plain(text):
    """Letters only. Spellings that sound the same count as equal."""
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


def groups(jobs, size):
    jobs = sorted(jobs, key=lambda j: j["seconds"])
    for start in range(0, len(jobs), size):
        part = jobs[start:start + size]
        yield part, [sound(j) for j in part]


def sound(job):
    wave, rate = sf.read(f"{sys.argv[2]}/{job['id']}.wav", dtype="float32")
    return torchaudio.functional.resample(torch.tensor(wave), rate, 16_000).numpy()


def gap(wave):
    """The longest pause inside the sentence, in seconds."""
    loud = np.flatnonzero(np.abs(wave) > 0.015)
    return float(np.diff(loud).max() / 16_000) if len(loud) > 1 else 9.0


@torch.inference_mode()
def whisper(jobs):
    from transformers import WhisperForConditionalGeneration, WhisperProcessor
    proc = WhisperProcessor.from_pretrained(str(HERE / "ear"))
    ear = WhisperForConditionalGeneration.from_pretrained(str(HERE / "ear"), dtype=torch.float16).to(DEV).eval()
    end = proc.tokenizer.convert_tokens_to_ids("<|endoftext|>")
    for lang in ("hi", "en"):
        start = proc.tokenizer.convert_tokens_to_ids(["<|startoftranscript|>", f"<|{lang}|>", "<|transcribe|>", "<|notimestamps|>"])
        for part, waves in groups([j for j in jobs if j["lang"] == lang], 16):
            heard = ear.model.encoder(proc(waves, sampling_rate=16_000, return_tensors="pt").input_features.to(DEV, torch.float16)).last_hidden_state
            ids = step = torch.tensor([start] * len(part), device=DEV)
            past, done = None, torch.zeros(len(part), dtype=torch.bool)
            for _ in range(200):
                out = ear.model.decoder(input_ids=step, encoder_hidden_states=heard, past_key_values=past, use_cache=True)
                past, logits = out.past_key_values, ear.proj_out(out.last_hidden_state[:, -1]).float()
                logits[:, end + 1:] = -1e9
                step = logits.argmax(-1, keepdim=True)
                step[done.to(DEV)] = end
                ids, done = torch.cat([ids, step], 1), done | (step[:, 0] == end).cpu()
                if done.all():
                    break
            for job, text in zip(part, proc.batch_decode(ids.cpu(), skip_special_tokens=True)):
                job["heard"] = [text.strip()]


@torch.inference_mode()
def maya(jobs):
    from transformers import AutoModelForMultimodalLM, AutoProcessor
    from transformers.models.qwen3_asr import modeling_qwen3_asr
    if DEV == "xpu":  # it counts with the step above
        modeling_qwen3_asr.torch_compilable_check = lambda *a, **k: None
    proc = AutoProcessor.from_pretrained(str(HERE / "ear-maya"), local_files_only=True)
    ear = AutoModelForMultimodalLM.from_pretrained(str(HERE / "ear-maya"), dtype=torch.bfloat16, local_files_only=True).to(DEV).eval()
    for part, waves in groups([j for j in jobs if j["lang"] == "hi"], 12):
        asked = proc.apply_transcription_request(audio=waves, prompt=["style: native"] * len(part), language=["Hindi"] * len(part)).to(DEV, torch.bfloat16)
        out = ear.generate(**asked, max_new_tokens=160, do_sample=False)
        for job, text in zip(part, proc.decode(out[:, asked["input_ids"].shape[1]:], return_format="transcription_only")):
            job["heard"].append(text.strip())


jobs = [j for j in json.load(open(sys.argv[1], encoding="utf-8")) if os.path.exists(f"{sys.argv[2]}/{j['id']}.wav")]
for j in jobs:
    wave = sound(j)
    j["seconds"], j["gap"] = len(wave) / 16_000, gap(wave)
print(f"listening to {len(jobs)} takes on {DEV}", flush=True)
whisper(jobs)
if DEV == "xpu":
    torch.xpu.empty_cache()
maya(jobs)
scores = json.load(open(sys.argv[3], encoding="utf-8")) if os.path.exists(sys.argv[3]) else {}
for j in jobs:
    texts = [plain(t) for t in {j["text"], j["say"]}]
    match = [max(near(t, plain(h)) for t in texts) for h in j["heard"]]
    pace = len(j["say"]) / j["seconds"]
    # Accuracy decides. Between equal takes, a calm one without a long pause wins.
    score = float(np.mean(match)) - max(0, pace - 11) * 0.006 - max(0, j["gap"] - 0.7) * 0.1
    scores[j["id"]] = {"score": round(score, 4), "match": [round(m, 3) for m in match], "pace": round(pace, 1), "gap": round(j["gap"], 2), "heard": j["heard"]}
json.dump(scores, open(sys.argv[3], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
