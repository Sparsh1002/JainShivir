# Speaks live with the graphs that convert.py made. serve.py uses it, and it needs no PyTorch.
# Speech is made in frames of 80 ms. Up to four sentences are made together, which takes little longer than one alone, and a new
# sentence can join while others are being made. Each one gives its sound in parts, so it can be played before it is finished.
import json, math, os, queue, sys, threading, time
from collections import deque
from pathlib import Path

HERE = Path(os.environ["VOICE_DIR"])
sys.path[:0] = [str(HERE / "ov"), str(HERE / "maya" / "code")]
import numpy as np
import openvino as ov
from tokenizers import Tokenizer
from spoken import spoken

FAST = HERE / "fast"
RATE, FRAME = 24_000, 1920
LEVELS, END, TOP = 32, 2048, 64
TOGETHER = 4  # rows in the frame graph
WINDOW, PART = 72, 8  # frames the sound decoder sees, and new frames in each part
LONGEST_MEMORY = 1500  # a long line of sentences starts afresh after this many steps
BITS = os.environ.get("VOICE_BITS", "8")


class Line:
    """One sentence. hear(sound, last) gets its sound part by part. Setting left stops it."""

    def __init__(self, text, lang, name, hear):
        self.text, self.lang, self.name, self.hear = text, lang, name, hear
        self.left, self.whole = False, False
        self.codes, self.given = [], 0
        self.recent, self.hazard = deque(maxlen=12), 0.0
        self.fed = []  # what the model heard of itself, one vector for each frame


class Quick:
    def __init__(self, bits=BITS, device="GPU"):
        core = ov.Core()
        core.set_property({"CACHE_DIR": str(FAST / "cache")})
        fast = {"PERFORMANCE_HINT": "LATENCY", "INFERENCE_PRECISION_HINT": "f16"}
        load = lambda name: core.compile_model(str(FAST / f"{name}.xml"), device, fast).create_infer_request()
        self.backbone, self.frame, self.decoder = load(f"backbone-int{bits}"), load(f"frame{TOGETHER}-int{bits}"), load(f"sound{WINDOW}")
        self.tokens = Tokenizer.from_file(str(HERE / "maya/model/backbone/tokenizer.json"))
        self.vectors, self.open = np.load(FAST / "words.npy", mmap_mode="r"), np.load(FAST / "open.npy")
        self.close = np.load(FAST / "close.npy")
        self.before = {path.stem[7:]: np.load(path) for path in FAST.glob("before-*.npy")}
        self.lengths = json.load(open(HERE / "maya/code/configs/text_frames_prior.json"))
        self.random = np.random.default_rng()
        self.waiting = queue.PriorityQueue()  # (place in its answer, turn, line)
        self.step_ms, self.moved = 150.0, time.monotonic()

    line = staticmethod(Line)

    def prompt(self, line):
        said = spoken(line.text, line.lang)
        # Every sentence follows the same short one of its speaker, so the voice and its pitch stay the same.
        before = self.before.get(f"{line.name}-{line.lang}")
        start = f"<|lang:{line.lang}|>" if before is None else ""
        ids = self.tokens.encode(f"{start}{{{line.name}}}: {said}<|audio|>", add_special_tokens=False).ids
        usual = self.lengths[line.lang]
        line.expected = usual["affine_a"] + usual["affine_b"] * len(said)
        line.least = int(max(4, 0.4 * line.expected))
        line.most = int(min(700, 1.8 * line.expected + usual["resid_p99"]))
        x = np.asarray(self.vectors[ids], np.float32)
        x[-1] += self.open
        return x if before is None else np.concatenate([before, x])

    def choose(self, line, logits):
        """The first code of the next frame, or None at the end of the sentence."""
        logits = logits.astype(np.float32) / 0.9
        if line.recent:
            logits[list(set(line.recent))] -= 0.8
        best = np.argpartition(logits, -TOP)[-TOP:]
        chance = np.exp(logits[best] - logits[best].max())
        chance /= chance.sum()
        end = float(chance[best == END].sum())
        done = len(line.codes)
        if done >= line.least:
            line.hazard = 1 - (1 - line.hazard) * (1 - end)
            if best[chance.argmax()] == END or end >= 0.35 or line.hazard >= 0.6:
                line.whole = True
                return None
        if done >= line.most:
            return None
        chance[best == END] = 0
        code = int(best[(chance / self.random.exponential(size=TOP)).argmax()])
        line.recent.append(code)
        return code

    def give(self, line, last):
        """Turns the newest frames into sound. The decoder also sees the frames before them, so the parts join exactly."""
        count = len(line.codes)
        while line.given < count or last:
            stop = min(count, line.given + PART * 2)
            start = max(0, stop - WINDOW)
            sound = np.zeros(0, np.float32)
            if stop > line.given:
                codes = np.zeros((1, LEVELS, WINDOW), np.int64)
                codes[0, :, :stop - start] = np.stack(line.codes[start:stop], -1)
                made = self.decoder.infer([codes])[0][0]
                sound = np.asarray(made[(line.given - start) * FRAME:(stop - start) * FRAME], np.float32)
            line.given = stop
            line.hear(sound, last and stop == count)
            if stop == count:
                return

    def run(self):
        """Makes everything in the queue, and waits for more. Runs in a thread of its own."""
        while True:
            try:
                self.make(self.waiting.get(timeout=20)[-1])
            except queue.Empty:
                self.stay_awake()
            except Exception as error:  # one bad sentence must not stop the voice
                print("A sentence failed:", type(error).__name__, error, flush=True)

    def stay_awake(self):
        """One silent frame now and then. Otherwise Windows moves the model out of memory, and the next answer waits for it."""
        self.backbone.reset_state()
        self.backbone.infer({"embeds": np.zeros((1, 1, self.open.shape[0]), np.float32), "mask": np.ones((1, 1), np.int64), "position": np.zeros((1, 1), np.int64), "beam": np.zeros(1, np.int32)})
        self.frame.infer({"state": np.zeros((TOGETHER, self.open.shape[0]), np.float32), "cb0": np.zeros(TOGETHER, np.int64), "luck": np.zeros((TOGETHER, LEVELS - 1, TOP), np.float32)})
        self.decoder.infer([np.zeros((1, LEVELS, WINDOW), np.int64)])

    def make(self, first):
        rows, joining = [], [first]
        feedback = mask = place = None
        try:
            self.backbone.reset_state()
            while True:
                began = time.monotonic()
                room = TOGETHER - len(rows) if mask is None or mask.shape[1] < LONGEST_MEMORY else 0
                while len(joining) < room and not self.waiting.empty():
                    joining.append(self.waiting.get()[-1])
                joining = [line for line in joining if not line.left]
                if not rows and not joining:
                    return
                prompts = [self.prompt(line) for line in joining]
                old, long = len(rows), max([1] + [len(x) for x in prompts])
                # New rows see nothing of the past. Rows that already speak see nothing of the longer first step of the new ones.
                count, past = old + len(joining), 0 if mask is None else mask.shape[1]
                x, seen, at = np.zeros((count, long, self.open.shape[0]), np.float32), np.zeros((count, past + long), np.int64), np.zeros((count, long), np.int64)
                if old:
                    x[:old, -1], seen[:old, :past], seen[:old, -1], at[:old, -1] = feedback, mask, 1, place
                for i, prompt in enumerate(prompts, old):
                    x[i, -len(prompt):], seen[i, -len(prompt):], at[i, -len(prompt):] = prompt, 1, np.arange(len(prompt))
                kept = keep if old else [0]
                out = self.backbone.infer({"embeds": x, "mask": seen, "position": at, "beam": np.array(kept + [0] * len(joining), np.int32) if past else np.arange(count, dtype=np.int32)})
                state, logits = np.array(out["state"], np.float32), np.array(out["logits"], np.float32)
                rows, joining, place = rows + joining, [], at[:, -1] + 1
                chosen = [None if line.left else self.choose(line, logits[i]) for i, line in enumerate(rows)]
                for line, code in zip(rows, chosen):
                    if code is None and not line.left:
                        self.give(line, True)
                keep = [i for i, code in enumerate(chosen) if code is not None]
                rows, mask, place = [rows[i] for i in keep], seen[keep], place[keep]
                if rows:
                    live = len(rows)
                    states, cb0 = np.zeros((TOGETHER, state.shape[1]), np.float32), np.zeros(TOGETHER, np.int64)
                    states[:live], cb0[:live] = state[keep], [chosen[i] for i in keep]
                    luck = -np.log(self.random.exponential(size=(TOGETHER, LEVELS - 1, TOP)) + 1e-12).astype(np.float32)
                    out = self.frame.infer({"state": states, "cb0": cb0, "luck": luck})
                    codes, feedback = np.array(out["codes"]), np.array(out["feedback"], np.float32)[:live]
                    for line, code, heard in zip(rows, codes, feedback):
                        line.codes.append(code)
                        line.fed.append(heard)
                        if len(line.codes) - line.given >= PART:
                            self.give(line, False)
                self.moved = time.monotonic()
                self.step_ms += 0.1 * ((self.moved - began) * 1000 - self.step_ms)
        finally:  # after a fault, nobody waits for ever
            for line in rows + joining:
                line.hear(np.zeros(0, np.float32), True)

    def speak(self, lines):
        """Whole sentences at once, for tests: [(text, lang, name)] gives [(sound, ended by itself)]."""
        parts = [[] for _ in lines]
        made = [Line(*line, lambda sound, last, i=i: parts[i].append(sound)) for i, line in enumerate(lines)]
        for i, line in enumerate(made):
            self.waiting.put((i, i, line))
        while not self.waiting.empty():
            self.make(self.waiting.get()[-1])
        return [(np.concatenate(part), line.whole) for part, line in zip(parts, made)]
