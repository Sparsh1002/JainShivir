# Prepares Maya 2 Native for quick speech on Intel graphics. Run it once: the result stays in VOICE_DIR/fast and serve.py uses it.
#   $env:VOICE_DIR = "C:\\path\\to\\voice"
#   env\Scripts\python.exe voice\convert.py
# It is the same model with the same voices. Its weights are stored in 8 or 4 bits, and all the small steps of one frame of speech
# (80 ms) become one graph, so the graphics chip does not wait for Python between them.
# VOICE_DIR also needs "ov", a folder with these packages:  uv pip install --target ov openvino nncf
import gc, json, math, os, sys
from pathlib import Path

os.environ.setdefault("TORCH_DISABLE_NATIVE_JIT", "1")
HERE = Path(os.environ["VOICE_DIR"])
sys.path[:0] = [str(HERE / "ov"), str(HERE / "maya" / "code")]
import numpy as np
import nncf
import openvino as ov
import torch
import torch.nn as nn
import torch.nn.functional as F
from openvino._offline_transformations import apply_make_stateful_transformation
from openvino.frontend.pytorch.patch_model import __make_16bit_traceable as keep_half
from safetensors import safe_open
from tts.model.depth_v2 import GROUP_OF_LEVEL, LAYERS, D, H

for name in ("trace", "script", "freeze"):  # newer PyTorch moved these, and OpenVINO looks for them in the old place
    if not hasattr(torch.jit, name):
        setattr(torch.jit, name, getattr(torch.jit._trace if name == "trace" else torch.jit._script if name == "script" else torch.jit._freeze, name))

OUT = HERE / "fast"
LEVELS, CODES, TOP, HEAD = 32, 2048, 64, D // H
model_dir = HERE / "maya" / "model"
config = json.load(open(model_dir / "backbone" / "config.json"))
WIDTH, DEPTH, HEADS, KV, HEAD_DIM = config["hidden_size"], config["num_hidden_layers"], config["num_attention_heads"], config["num_key_value_heads"], config["head_dim"]
where = json.load(open(model_dir / "model.safetensors.index.json"))["weight_map"]
files = {name: safe_open(model_dir / name, "pt") for name in set(where.values())}
get = lambda name, dtype=torch.float32: files[where[name]].get_tensor(name).to(dtype)


def linear(name, dtype):
    weight = get(f"{name}.weight", dtype)
    made = nn.Linear(weight.shape[1], weight.shape[0], bias=False, device="meta")
    made.weight = nn.Parameter(weight, requires_grad=False)
    return made


class Norm(nn.Module):
    def __init__(self, name):
        super().__init__()
        self.weight = nn.Parameter(get(f"{name}.weight"), requires_grad=False)

    def forward(self, x):
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + 1e-6) * self.weight


def turn(x, cos, sin):
    a, b = x.chunk(2, -1)
    return x * cos + torch.cat([-b, a], -1) * sin


class Layer(nn.Module):
    def __init__(self, at):
        super().__init__()
        name = f"backbone.lm.model.layers.{at}"
        self.n1, self.n2 = Norm(f"{name}.input_layernorm"), Norm(f"{name}.post_attention_layernorm")
        self.qn, self.kn = Norm(f"{name}.self_attn.q_norm"), Norm(f"{name}.self_attn.k_norm")
        for short, part in (("q", "self_attn.q_proj"), ("k", "self_attn.k_proj"), ("v", "self_attn.v_proj"), ("o", "self_attn.o_proj"), ("gate", "mlp.gate_proj"), ("up", "mlp.up_proj"), ("down", "mlp.down_proj")):
            setattr(self, short, linear(f"{name}.{part}", torch.float16))

    def forward(self, x, cos, sin, mask, past_k, past_v):
        B, T, _ = x.shape
        y = self.n1(x)
        q = self.qn(self.q(y).view(B, T, HEADS, HEAD_DIM)).transpose(1, 2)
        k = self.kn(self.k(y).view(B, T, KV, HEAD_DIM)).transpose(1, 2)
        v = self.v(y).view(B, T, KV, HEAD_DIM).transpose(1, 2)
        q, k = turn(q, cos, sin), turn(k, cos, sin)
        k, v = torch.cat([past_k, k], 2), torch.cat([past_v, v], 2)
        wide = lambda t: t[:, :, None].expand(-1, -1, HEADS // KV, -1, -1).reshape(B, HEADS, -1, HEAD_DIM)
        a = F.scaled_dot_product_attention(q, wide(k), wide(v), attn_mask=mask)
        x = x + self.o(a.transpose(1, 2).reshape(B, T, HEADS * HEAD_DIM))
        y = self.n2(x)
        return x + self.down(F.silu(self.gate(y)) * self.up(y)), k, v


class Backbone(nn.Module):
    """Text and earlier frames in, the state of the next frame out."""

    def __init__(self):
        super().__init__()
        self.layers = nn.ModuleList(Layer(at) for at in range(DEPTH))
        self.norm, self.cb0 = Norm("backbone.lm.model.norm"), linear("backbone.cb0_head", torch.float16)
        theta = config["rope_parameters"]["rope_theta"]
        self.register_buffer("speed", 1.0 / theta ** (torch.arange(0, HEAD_DIM, 2).float() / HEAD_DIM))

    def forward(self, embeds, mask, position, beam, *past):
        turns = (position[:, :, None].float() * self.speed[None, None]).repeat(1, 1, 2)[:, None]
        cos, sin = turns.cos(), turns.sin()
        T, total = embeds.shape[1], mask.shape[1]
        places = torch.arange(total)
        news = places[total - T:, None]
        # An empty place at least sees itself, because seeing nothing at all would give no number.
        allowed = (places <= news)[None, None] & mask[:, None, None, :].bool() | (places == news)[None, None]
        x, kept = embeds, []
        for at, layer in enumerate(self.layers):
            x, k, v = layer(x, cos, sin, allowed, past[2 * at].index_select(0, beam), past[2 * at + 1].index_select(0, beam))
            kept += [k, v]
        h = self.norm(x[:, -1:])[:, 0]
        return (h, self.cb0(h), *kept)


class Block(nn.Module):
    def __init__(self, group, layer):
        super().__init__()
        name = f"depth.groups.{group}.{layer}"
        self.qkv, self.o, self.f1, self.f2 = (linear(f"{name}.{part}", torch.float32) for part in ("qkv", "o", "f1", "f2"))
        self.n1, self.n2 = nn.LayerNorm(D), nn.LayerNorm(D)
        for part in ("n1", "n2"):
            getattr(self, part).load_state_dict({kind: get(f"{name}.{part}.{kind}") for kind in ("weight", "bias")})


class Frame(nn.Module):
    """The 31 inner levels of one frame, with the choice of every code inside the graph."""

    def __init__(self):
        super().__init__()
        self.groups = nn.ModuleList(nn.ModuleList(Block(g, i) for i in range(LAYERS)) for g in range(11))
        self.heads = nn.ModuleList(linear(f"depth.heads.{i}", torch.float32) for i in range(LEVELS - 1))
        self.start, self.norm = linear("depth.in_proj", torch.float32), nn.LayerNorm(D)
        self.norm.load_state_dict({kind: get(f"depth.norm.{kind}") for kind in ("weight", "bias")})
        place = get("depth.level_emb.weight")
        self.register_buffer("first", place[0])
        # Every code with its place already added.
        table = (get("depth.code_lo.weight") @ get("depth.code_up.weight").T).view(LEVELS - 1, CODES, D) + place[1:LEVELS, None]
        self.register_buffer("table", table.reshape(-1, D).half())
        self.register_buffer("back", get("audio_in.table.weight", torch.float16))
        self.register_buffer("back_norm", get("audio_in.norm.weight"))
        # The voices are chosen by name, so the speaker input is the same for everyone and becomes a constant.
        memory = get("depth.null_mem").view(1, 1, D)
        for i in range(LAYERS):
            _, v = (memory @ get(f"depth.cross.{i}.kv.weight").T).chunk(2, -1)
            self.register_buffer(f"cross{i}", v @ get(f"depth.cross.{i}.o.weight").T)

    def forward(self, h, cb0, luck):
        B = h.shape[0]
        prefix = [(self.start(h) + self.first)[:, None], self.table[cb0][:, None].float()]
        codes, before, kv = [cb0], None, None
        for level in range(1, LEVELS):
            group = GROUP_OF_LEVEL[level]
            again = group == before
            if not again:
                kv = [None] * LAYERS
            x = prefix[level] if again else torch.cat(prefix, 1)
            for i, block in enumerate(self.groups[group]):
                T = x.shape[1]
                q, k, v = block.qkv(block.n1(x)).view(B, T, 3, H, HEAD).permute(2, 0, 3, 1, 4).unbind(0)
                if again:
                    k, v = torch.cat([kv[i][0], k], 2), torch.cat([kv[i][1], v], 2)
                kv[i] = (k, v)
                shut = None if again else torch.ones(T, T, dtype=torch.bool).tril()
                x = x + block.o(F.scaled_dot_product_attention(q, k, v, attn_mask=shut).transpose(1, 2).reshape(B, T, D))
                x = x + block.f2(F.gelu(block.f1(block.n2(x)))) + getattr(self, f"cross{i}")
            best, which = (self.heads[level - 1](self.norm(x[:, -1])) / 0.7).topk(TOP, -1)
            code = which.gather(1, (best + luck[:, level - 1]).argmax(-1, keepdim=True))[:, 0]
            codes.append(code)
            if level + 1 < LEVELS:
                prefix.append(self.table[code + level * CODES][:, None].float())
            before = group
        codes = torch.stack(codes, -1)
        e = self.back[codes + torch.arange(LEVELS) * CODES].float().sum(1) / math.sqrt(LEVELS)
        return codes, e * torch.rsqrt(e.pow(2).mean(-1, keepdim=True) + torch.finfo(torch.float32).eps) * self.back_norm


def save(made, name, bits):
    kind = {8: nncf.CompressWeightsMode.INT8_ASYM, 4: nncf.CompressWeightsMode.INT4_ASYM}[bits]
    more = {} if bits == 8 else {"group_size": 64, "ratio": 1.0}
    small = nncf.compress_weights(made, mode=kind, **more)
    ov.save_model(small, OUT / f"{name}-int{bits}.xml", compress_to_fp16=True)
    print(f"{name}-int{bits}: {(OUT / f'{name}-int{bits}.bin').stat().st_size / 2**20:.0f} MB", flush=True)


def backbone(bits):
    model = Backbone().eval()
    keep_half(model)
    past = [torch.zeros(2, KV, 3, HEAD_DIM) for _ in range(2 * DEPTH)]
    example = (torch.zeros(2, 2, WIDTH), torch.ones(2, 5, dtype=torch.long), torch.tensor([[3, 4]] * 2), torch.arange(2, dtype=torch.int32), *past)
    made = ov.convert_model(model, example_input=example)
    names = ["embeds", "mask", "position", "beam"] + [f"past.{i}.{kind}" for i in range(DEPTH) for kind in ("key", "value")]
    for port, name in zip(made.inputs, names):
        port.get_tensor().set_names({name})
    outs = ["state", "logits"] + [name.replace("past", "present") for name in names[4:]]
    for port, name in zip(made.outputs, outs):
        port.get_tensor().set_names({name})
    made.reshape({"embeds": [-1, -1, WIDTH], "mask": [-1, -1], "position": [-1, -1], "beam": [-1], **{name: [-1, KV, -1, HEAD_DIM] for name in names[4:]}})
    apply_make_stateful_transformation(made, dict(zip(names[4:], outs[2:])))
    del model
    gc.collect()
    save(made, "backbone", bits)


def frame(bits, together=4):
    model = Frame().eval()
    example = (torch.zeros(together, WIDTH), torch.zeros(together, dtype=torch.long), torch.zeros(together, LEVELS - 1, TOP))
    made = ov.convert_model(model, example_input=example, input=[ov.PartialShape(list(x.shape)) for x in example])
    for port, name in zip(made.inputs, ("state", "cb0", "luck")):
        port.get_tensor().set_names({name})
    for port, name in zip(made.outputs, ("codes", "feedback")):
        port.get_tensor().set_names({name})
    del model
    gc.collect()
    save(made, f"frame{together}", bits)


class Sound(nn.Module):
    """Codes in, sound out. It only looks backwards, so speech can be played while the rest is still being made."""

    def __init__(self):
        super().__init__()
        from transformers import MimiModel
        self.mimi = MimiModel.from_pretrained(str(HERE / "mimi"), attn_implementation="eager").eval()

    def forward(self, codes):
        x = self.mimi.quantizer.decode(codes)
        # The step from 12.5 to 25 a second, written out: Intel graphics gives a wrong result for it as a grouped convolution.
        w = self.mimi.upsample.conv.weight[None, :, 0, :, None]
        before = F.pad(x, (1, 0))[:, :, :-1]
        x = torch.stack([x * w[:, :, 0] + before * w[:, :, 2], x * w[:, :, 1] + before * w[:, :, 3]], -1).flatten(2).transpose(1, 2)
        length = x.shape[1]
        ahead = torch.full((length, length), -1e4).triu(1)[None, None]
        for layer in self.mimi.decoder_transformer.layers:
            x = layer(x, attention_mask=ahead, position_ids=torch.arange(length)[None])[0]
        return self.mimi.decoder(x.transpose(1, 2))[:, 0]


def sound(frames):
    made = ov.convert_model(Sound(), example_input=torch.zeros(1, LEVELS, frames, dtype=torch.long), input=[ov.PartialShape([1, LEVELS, frames])])
    ov.save_model(made, OUT / f"sound{frames}.xml", compress_to_fp16=True)


def words():
    """What the text needs: one vector for each token, and the two constants that open and close the sound."""
    np.save(OUT / "words.npy", get("backbone.lm.model.embed_tokens.weight", torch.float16).numpy())
    x = get("speaker_anchor.null_vec")[None]
    x = F.gelu(x @ get("speaker_anchor.fc1.weight").T + get("speaker_anchor.fc1.bias"))
    np.save(OUT / "open.npy", (x @ get("speaker_anchor.fc2.weight").T + get("speaker_anchor.fc2.bias"))[0].numpy())
    x = get("audio_in.aeos_in")
    np.save(OUT / "close.npy", (x * torch.rsqrt(x.pow(2).mean() + torch.finfo(torch.float32).eps) * get("audio_in.norm.weight")).numpy())


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    jobs = sys.argv[1:] or ["words", "backbone8", "frame8", "sound72"]
    with torch.inference_mode():
        for job in jobs:
            if job == "words":
                words()
            elif job.startswith("sound"):
                sound(int(job[5:]))
            else:
                {"backbone": backbone, "frame": frame}[job[:-1]](int(job[-1]))
