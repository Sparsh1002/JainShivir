# Maya 2 Native, a speech model trained on Indian speakers. serve.py speaks live with it, and frontend/scripts/make-voice.py records with it.
# The model's own server needs an NVIDIA card. This plain loop gives the same result on Intel graphics, NVIDIA, or the processor.
# VOICE_DIR is the folder with the model. frontend/scripts/make-voice.mjs lists what it needs.
import math, os, queue, sys, time

# PyTorch's extra kernels need a C compiler, and nothing here depends on them.
os.environ.setdefault("TORCH_DISABLE_NATIVE_JIT", "1")
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

HERE = Path(os.environ["VOICE_DIR"])
CODE = HERE / "maya" / "code"
sys.path.insert(0, str(CODE))
from tts.model.depth_v2 import GROUP_OF_LEVEL, LAYERS, D, H  # noqa: E402
from tts.model.load_s3 import load_model_for_eval  # noqa: E402
from tts.data.packing_v2 import PackerV2  # noqa: E402
from tts.tokens import AEOS_CLASS  # noqa: E402
from scripts import s2_serve_controls as S  # noqa: E402
from maya3.prompt import VoiceRegistry, load_named_voices  # noqa: E402
from spoken import spoken  # noqa: E402

LEVELS, HEAD = 32, D // H
RATE = 24_000
DEVICE = "xpu" if torch.xpu.is_available() else "cuda" if torch.cuda.is_available() else "cpu"


def pick(logits, temp, top_k):
    logits = logits.float() / temp
    kth = logits.topk(top_k, -1).values[:, -1:]
    probs = logits.masked_fill(logits < kth, -math.inf).softmax(-1)
    return (probs / torch.empty_like(probs).exponential_(1)).argmax(-1)


class Depth:
    """The 31 inner levels of a frame, reusing earlier work inside a group."""

    def __init__(self, model, dtype):
        d = self.d = model.depth.to(dtype)
        table = d.code_up(d.code_lo.weight).view(LEVELS - 1, d.n_codes, D)
        self.embed = (table + d.level_emb.weight[1:LEVELS, None]).contiguous()
        self.level0 = d.level_emb.weight[0].clone()
        self.audio_in, self.dtype = model.audio_in, dtype
        self.offsets = torch.arange(LEVELS, device=self.level0.device) * model.audio_in.n_codes

    def speaker(self, mem):  # (B, 1, D) -> one constant per layer
        out = []
        for block in self.d.cross:
            _, v = block.kv(mem.to(self.dtype)).chunk(2, -1)
            out.append(block.o(v))
        return out

    def frame(self, h, cb0, cross):
        d, B = self.d, h.shape[0]
        prefix = torch.empty(B, LEVELS, D, device=h.device, dtype=self.dtype)
        prefix[:, 0] = d.in_proj(h.to(self.dtype)) + self.level0
        prefix[:, 1] = self.embed[0][cb0]
        codes, previous, kv = [cb0], None, None
        for level in range(1, LEVELS):
            group = GROUP_OF_LEVEL[level]
            again = group == previous
            if not again:
                kv = [None] * LAYERS
            x = prefix[:, level:level + 1] if again else prefix[:, :level + 1]
            for i, block in enumerate(d.groups[group]):
                T = x.shape[1]
                q, k, v = block.qkv(block.n1(x)).view(B, T, 3, H, HEAD).permute(2, 0, 3, 1, 4)
                if again:
                    k, v = torch.cat([kv[i][0], k], 2), torch.cat([kv[i][1], v], 2)
                kv[i] = (k, v)
                a = F.scaled_dot_product_attention(q, k, v, is_causal=not again)
                x = x + block.o(a.transpose(1, 2).reshape(B, T, D))
                x = x + block.f2(F.gelu(block.f1(block.n2(x))))
                x = x + cross[i]
            code = pick(d.heads[level - 1](d.norm(x[:, -1])), 0.7, 64)
            codes.append(code)
            if level + 1 < LEVELS:
                prefix[:, level + 1] = self.embed[level][code]
            previous = group
        codes = torch.stack(codes, -1)
        e = self.audio_in.table(codes + self.offsets)
        return codes, self.audio_in.norm(e.sum(1) / math.sqrt(LEVELS))


@torch.inference_mode()
def generate(model, depth, prompts, limits, mins, mem, on_done=None):
    """One row for each sentence. on_done gets each row as soon as it is finished, while the others go on."""
    from transformers import DynamicCache
    dev, dt, B = prompts[0].device, prompts[0].dtype, len(prompts)
    longest = max(p.shape[1] for p in prompts)
    emb = torch.zeros(B, longest, prompts[0].shape[2], device=dev, dtype=dt)
    mask = torch.zeros(B, longest, dtype=torch.long, device=dev)
    for i, p in enumerate(prompts):  # shorter prompts are filled up on the left
        emb[i, longest - p.shape[1]:] = p[0]
        mask[i, longest - p.shape[1]:] = 1
    cache = DynamicCache()
    position = (mask.cumsum(1) - 1).clamp_min(0)
    cross = depth.speaker(mem.expand(B, -1, -1))
    lm = model.backbone.lm.model
    h = lm(inputs_embeds=emb, attention_mask=mask, position_ids=position, past_key_values=cache, use_cache=True).last_hidden_state[:, -1]
    at = position[:, -1:] + 1
    done = torch.zeros(B, dtype=torch.bool)
    hazard = torch.zeros(B)
    recent, out, reason, lengths = [], [], ["cap"] * B, [0] * B

    def finish(i, t, why):
        done[i], reason[i], lengths[i] = True, why, t
        if on_done:
            on_done(i, torch.stack([step[i] for step in out[:t]], -1).cpu())

    for t in range(max(limits) + 1):
        logits = model.backbone.cb0_logits(h).float() / 0.9
        if recent:
            seen = torch.zeros_like(logits).scatter_(1, torch.stack(recent[-12:], 1), 1.0)
            seen[:, AEOS_CLASS] = 0
            logits = logits - 0.8 * seen
        kth = logits.topk(64, -1).values[:, -1:]
        probs = logits.masked_fill(logits < kth, -math.inf).softmax(-1)
        end, best = probs[:, AEOS_CLASS].cpu(), probs.argmax(-1).cpu()
        for i in range(B):
            if done[i]:
                continue
            if t >= mins[i]:
                hazard[i] = 1 - (1 - hazard[i]) * (1 - end[i])
                if best[i] == AEOS_CLASS or end[i] >= 0.35 or hazard[i] >= 0.6:
                    finish(i, t, "end")
                    continue
            if t >= limits[i]:
                finish(i, t, "cap")
        if done.all():
            break
        probs[:, AEOS_CLASS] = 0
        cb0 = (probs / torch.empty_like(probs).exponential_(1)).argmax(-1).clamp_max(AEOS_CLASS - 1)
        recent.append(cb0)
        codes, feedback = depth.frame(h, cb0, cross)
        out.append(codes)
        mask = torch.cat([mask, mask.new_ones(B, 1)], 1)
        h = lm(inputs_embeds=feedback[:, None].to(dt), attention_mask=mask, position_ids=at, past_key_values=cache, use_cache=True).last_hidden_state[:, -1]
        at = at + 1
    codes = torch.stack(out, -1)  # (B, 32, T)
    return [codes[i, :, :lengths[i]].cpu() for i in range(B)], reason


class Maya:
    def __init__(self, device=DEVICE):
        from transformers import MimiModel
        self.device, self.dtype = device, torch.bfloat16
        cfg = {"model": {"backbone": str(HERE / "maya/model/backbone"), "attn": "sdpa"}}
        self.model, _ = load_model_for_eval(str(HERE / "maya/model"), device=device, dtype=self.dtype, cfg=cfg, verbose=False)
        self.mimi = MimiModel.from_pretrained(str(HERE / "mimi")).to(device).eval()
        self.packer = PackerV2(self.model.backbone.tokenizer, self.model.backbone.token_ids, max_tokens=8192)
        self.prior = S.load_prior(str(CODE / "configs/text_frames_prior.json"))
        self.voices = VoiceRegistry()
        load_named_voices(self.voices, str(HERE / "maya/model/voices/voices.json"))
        self.depth = Depth(self.model, self.dtype)
        self.mem = self.model.depth.null_mem.view(1, 1, D)

    def speak(self, lines, on_sound=None):
        """lines: [(text, "hi" or "en", voice name)]. Gives the sound of each line, and whether it ended by itself."""
        torch.manual_seed(time.time_ns() % 2**31)  # speaking a sentence again gives a new take
        prompts, limits, mins, sounds = [], [], [], [None] * len(lines)
        for text, lang, name in lines:
            text = spoken(text, lang)
            voice = self.voices.get(name)
            prompts.append(S.prompt_from_example(voice.builder.example(self.packer, voice, text, lang), self.model, self.device, self.dtype, LEVELS)[0])
            expected, spare = S.expected_frames(self.prior, lang, len(text))
            mins.append(int(max(4, 0.4 * expected)))
            limits.append(int(min(700, 1.8 * expected + spare)))

        def ready(i, codes):
            with torch.inference_mode():
                sounds[i] = self.mimi.decode(codes[None].to(self.device)).audio_values[0, 0].float().cpu().numpy()
            if on_sound:
                on_sound(i, sounds[i])

        _, reasons = generate(self.model, self.depth, prompts, limits, mins, self.mem, ready)
        return sounds, [reason == "end" for reason in reasons]


class Whole:
    """Stands in for quick.Quick where its graphs are missing: the same voices, and each sentence in one part."""
    TOGETHER = 8

    class Line:
        codes, expected = (), 0

        def __init__(self, text, lang, name, hear):
            self.text, self.lang, self.name, self.hear, self.left = text, lang, name, hear, False

    line = Line

    def __init__(self):
        self.maya, self.waiting, self.step_ms = Maya(), queue.PriorityQueue(), 0
        self.busy, self.rested = False, time.monotonic()

    @property
    def moved(self):  # PyTorch does not say how far it is
        return time.monotonic() if self.busy and time.monotonic() - self.rested < 300 else self.rested

    def run(self):
        while True:
            lines = [self.waiting.get()[-1]]
            time.sleep(0.05)  # the other sentences of the same answer arrive a moment later
            while len(lines) < self.TOGETHER and not self.waiting.empty():
                lines.append(self.waiting.get()[-1])
            lines = [line for line in lines if not line.left]
            if not lines:
                continue
            self.busy, self.rested, given = True, time.monotonic(), set()

            def ready(i, sound):
                given.add(i)
                lines[i].hear(sound, True)

            try:
                self.maya.speak([(line.text, line.lang, line.name) for line in lines], ready)
            except Exception as error:  # one bad sentence must not stop the server
                print("A sentence failed:", type(error).__name__, error, flush=True)
            for i, line in enumerate(lines):
                if i not in given:
                    line.hear(np.zeros(0, np.float32), True)
            self.busy, self.rested = False, time.monotonic()
