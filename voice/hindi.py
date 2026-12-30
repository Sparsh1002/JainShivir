# Maya Transcribe, which writes noisy and short Hindi better than Whisper. listen.py starts this as its own process when LISTEN_HINDI=maya,
# because it needs PyTorch, and so that its memory is free again when it stops. It reads sound from stdin and answers on stdout:
# four bytes with the number of samples, then the samples. The answer is one line of JSON. Nothing is saved or logged.
import json, os, struct, sys

os.environ.setdefault("TORCH_DISABLE_NATIVE_JIT", "1")
from pathlib import Path

answers = os.fdopen(os.dup(1), "w", encoding="utf-8", newline="\n")
os.dup2(2, 1)  # anything a library prints must not mix with the answers

import numpy as np  # noqa: E402
import torch  # noqa: E402
from transformers import AutoModelForMultimodalLM, AutoProcessor  # noqa: E402

RATE = 16_000
torch.set_num_threads(int(os.environ.get("LISTEN_THREADS", "8")))
folder = str(Path(os.environ["VOICE_DIR"]) / "ear-maya")
processor = AutoProcessor.from_pretrained(folder, local_files_only=True)
model = AutoModelForMultimodalLM.from_pretrained(folder, dtype=torch.bfloat16, local_files_only=True).eval()


def write(sound):
    asked = processor.apply_transcription_request(audio=sound, prompt="style: native", language="Hindi").to("cpu", torch.bfloat16)
    most = 24 + len(sound) * 14 // RATE
    with torch.inference_mode():
        out = model.generate(**asked, max_new_tokens=most, do_sample=False)[:, asked["input_ids"].shape[1]:]
    if out.shape[1] >= most:  # it did not stop by itself, so it got stuck
        return ""
    return processor.decode(out, return_format="transcription_only")[0].strip()


write(np.zeros(RATE, np.float32))  # the first one is always slow
print(json.dumps({"ready": True}), file=answers, flush=True)
while head := sys.stdin.buffer.read(4):
    sound = np.frombuffer(sys.stdin.buffer.read(4 * struct.unpack("<I", head)[0]), dtype=np.float32)
    try:
        answer = {"text": write(sound)}
    except Exception as error:
        answer = {"failed": type(error).__name__}
    print(json.dumps(answer), file=answers, flush=True)
