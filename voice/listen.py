# Writes down a spoken question and says whether it was Hindi or English. The API asks this server, and phones never reach it directly.
#   $env:VOICE_DIR = "C:\\path\\to\\voice"
#   listen-env\Scripts\python.exe voice\listen.py
# POST /listen with the recording as the body and its type in Content-Type answers {"text": "...", "language": "hi", "en" or null}.
# /listen?before=hi or en gives the language of the last question, which decides when a few words are unclear.
# An empty text means that nobody spoke. GET /health answers when it is ready.
# The recording and its words stay in memory until the answer is sent. Nothing is saved or logged.
# It runs on the processor, so the graphics chip stays free for the speaking voice. README.md says how the model is made.
# LISTEN_HINDI=maya lets Maya Transcribe write the Hindi (see hindi.py). It needs about 2 GB more, and Whisper writes when there is no room for it.
import atexit, ctypes, io, json, os, queue, re, struct, subprocess, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs

import av
import ctranslate2
import numpy as np
from faster_whisper.feature_extractor import FeatureExtractor
from faster_whisper.tokenizer import Tokenizer
from faster_whisper.vad import VadOptions, get_speech_timestamps
import tokenizers

from phrases import fold, settle

PORT = int(os.environ.get("LISTEN_PORT", "4011"))
THREADS = int(os.environ.get("LISTEN_THREADS", "8"))
RATE = 16_000
LONGEST = 30  # seconds, which is also what the model hears at once
LARGEST = 3_000_000
QUEUE = 4
FULL, SHORTEST = 3000, 600  # hundredths of a second
CLEAR = 0.7  # a language this likely is taken at once
CERTAIN = 0.95  # one to three words of Hindi are often taken for English, so there English must be this likely
UNSURE, GUESSED = -0.7, -1.1  # below the first it listens again, and below the second the words are only a guess
BRIEF, LEAN = 2.4, 0.6  # up to this many seconds is one to three words, and then the language of the last question counts this much more
ROOM = 4.0  # GB that must be free before Maya Transcribe is loaded
# The kind of file is fixed by its type, so a recording can never be a playlist that points to another file or address.
FORMATS = {"audio/webm": "matroska", "audio/ogg": "ogg", "audio/mp4": "mov", "audio/wav": "wav"}
# Spoken Hindi is sometimes taken for a close relative. All of these count as Hindi here.
HINDI = ("hi", "ur", "mr", "ne", "pa", "sa", "sd", "gu")
# Words the model should expect, in the script the text must come back in.
HINTS = {
    "hi": "जैन धर्म के प्रश्न: सामायिक, प्रतिक्रमण, नवकार मंत्र, णमोकार, तीर्थंकर, महावीर स्वामी, अनुमोदना, मुहपत्ती, पर्युषण, संवत्सरी, अहिंसा, मोक्ष, साधु जी।",
    "en": "Jai Jinendra. Questions about Jain dharma: samayik, pratikraman, Navkar mantra, Tirthankar, Mahavir Swami, Anumodana, muhpatti, Paryushan, Samvatsari, ahimsa, karma, moksha, Sadhu ji.",
}
# For one to three words the phrases people say come first. In longer questions these would creep into the text.
BRIEF_HINTS = {
    "hi": "जय जिनेन्द्र। णमो अरिहंताणं। मिच्छामि दुक्कडं। खमत खामणा। जय महावीर। क्यों? कैसे? कब? और बताइए। मोक्ष क्या है? नवकार क्या है? सामायिक, प्रतिक्रमण।",
    "en": "Jai Jinendra. Namo Arihantanam. Michhami Dukkadam. Khamat Khamna. Jai Mahavir. Why? Tell me more. What is moksha? What is Navkar? Samayik, pratikraman.",
}
# What the model tends to write when it hears only noise.
MADE_UP = re.compile(r"^(thank you( so much)?( for watching)?|thanks for watching|please subscribe|you|bye|धन्यवाद|शुक्रिया|सब्सक्राइब करें)[\s.!।]*$", re.I)


def read(body, kind):
    """The recording as one channel at 16,000 samples a second, or an error when it is not a recording."""
    parts, total = [], 0
    with av.open(io.BytesIO(body), format=FORMATS[kind]) as file:
        change = av.AudioResampler(format="flt", layout="mono", rate=RATE)
        for frame in file.decode(audio=0):
            for piece in change.resample(frame):
                parts.append(piece.to_ndarray().reshape(-1))
                total += len(parts[-1])
            if total >= LONGEST * RATE:
                break
    return np.concatenate(parts)[:LONGEST * RATE] if parts else np.zeros(0, np.float32)


def same_start(one, other):
    one, other = fold(one), fold(other)
    return one == other or len(os.path.commonprefix([one, other])) >= max(3, min(len(one), len(other)) - 1)


def said_once(text):
    """A short window can make the model write the same words again and again. Gives the text without that, and whether it got stuck."""
    words = text.split()
    plain = [re.sub(r"[^\w\u0900-\u097f]", "", word).lower() for word in words]
    # The second round can be shorter than the first, but three words must come again.
    for size in range(1, max(len(words) // 2, min(len(words) - 3, len(words) * 2 // 3)) + 1):
        first = plain[:size]
        # The very last word may have been cut off in the middle, but "धीरे धीरे चलो" is not a repeat.
        cut = any(word.startswith(plain[-1]) for word in first)
        if cut and plain[size:size * 2] == first and all(word in first for word in plain[size * 2:-1]):
            return " ".join(words[:size]).rstrip(",;"), False
        # Or it wrote the same with other endings. "What is jiva? What is ajiva?" is two questions, so the beginnings must be the same.
        alike = [same_start(word, first[at % size]) for at, word in enumerate(plain)]
        if size > 1 and all(alike[:-1]) and (alike[-1] or cut):
            return " ".join(words[:size]).rstrip(",;"), False
    stuck = any(len(set(plain[at:at + 4])) == 1 for at in range(len(plain) - 3))
    # Voices in the background can add a phrase over and over at the end. Hindi doubles words on purpose, so short ones need three rounds.
    at = 0
    while at < len(plain):
        for size in range(2, (len(plain) - at) // 2 + 1):
            rounds = 1
            while plain[at + size * rounds:at + size * (rounds + 1)] == plain[at:at + size]:
                rounds += 1
            if rounds > 2 or rounds == 2 and size > 3:
                del words[at + size:at + size * rounds], plain[at + size:at + size * rounds]
                break
        at += 1
    return " ".join(words), stuck


def free_memory():
    """GB that can be used right now."""
    if sys.platform != "win32":
        return int(re.search(r"MemAvailable:\s+(\d+)", Path("/proc/meminfo").read_text())[1]) / 2**20
    numbers = (ctypes.c_ulonglong * 8)()
    ctypes.cast(numbers, ctypes.POINTER(ctypes.c_ulong))[0] = ctypes.sizeof(numbers)
    ctypes.windll.kernel32.GlobalMemoryStatusEx(numbers)
    return numbers[2] / 2**30


class HindiWriter:
    """Maya Transcribe in a process of its own. Without room for it, or after a fault, it stays off and Whisper writes the Hindi."""

    def __init__(self, folder):
        self.process, self.lines = None, queue.Queue()
        if free_memory() < ROOM:
            return print(f"Maya Transcribe stays off, because less than {ROOM:.0f} GB of memory is free.", flush=True)
        python = folder / "env" / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
        packages = folder / "ear-env"
        inner = packages / "Lib" / "site-packages"
        self.process = subprocess.Popen([str(python), "-W", "ignore", str(Path(__file__).with_name("hindi.py"))], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, env={**os.environ, "PYTHONPATH": str(inner if inner.exists() else packages)}, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        atexit.register(self.stop)
        threading.Thread(target=lambda out: [self.lines.put(line) for line in out], args=(self.process.stdout,), daemon=True).start()
        if not self.answer(120):
            print("Maya Transcribe did not start.", flush=True)

    def answer(self, seconds):
        try:
            answer = json.loads(self.lines.get(timeout=seconds))
            if "failed" not in answer:
                return answer
        except (queue.Empty, ValueError):
            pass
        self.stop()

    def write(self, sound):
        """The Hindi text, or an empty one when Whisper should write it."""
        if not self.process:
            return ""
        try:
            self.process.stdin.write(struct.pack("<I", len(sound)) + sound.astype(np.float32).tobytes())
            self.process.stdin.flush()
        except OSError:
            self.stop()
            return ""
        return (self.answer(12) or {}).get("text", "")

    def stop(self):
        if self.process:
            self.process.kill()
        self.process = None


class Ear:
    def __init__(self, folder, hindi=None):
        self.model = ctranslate2.models.Whisper(str(folder), device="cpu", compute_type="int8", intra_threads=THREADS, inter_threads=1)
        self.features = FeatureExtractor(feature_size=self.model.n_mels)
        words = tokenizers.Tokenizer.from_file(str(folder / "tokenizer.json"))
        self.words = {language: Tokenizer(words, True, task="transcribe", language=language) for language in HINTS}
        self.hindi = hindi
        self.one = threading.Lock()

    def listen(self, sound, window):
        """What the model makes of the sound, and how likely Hindi and English are. A window is in hundredths of a second."""
        sound = np.concatenate([sound, np.zeros(max(0, window * RATE // 100 - len(sound)), np.float32)])
        frames = np.ascontiguousarray(self.features(sound, padding=0)[None, :, :window], dtype=np.float32)
        heard = self.model.encode(ctranslate2.StorageView.from_array(frames))
        chances = {name.strip("<|>"): chance for name, chance in self.model.detect_language(heard)[0]}
        return heard, sum(chances.get(name, 0) for name in HINDI), chances.get("en", 0)

    def write(self, heard, language, seconds):
        """Gives (text, how sure of the words, whether it got stuck)."""
        words = self.words[language]
        hint = (BRIEF_HINTS if seconds <= BRIEF else HINTS)[language]
        prompt = [words.sot_prev, *words.encode(" " + hint), *words.sot_sequence, words.no_timestamps]
        found = self.model.generate(heard, [prompt], beam_size=1, max_length=len(prompt) + min(200, 24 + int(seconds * 12)), return_scores=True)[0]
        text, stuck = said_once(" ".join(words.decode(found.sequences_ids[0]).split()))
        return text, found.scores[0], stuck

    def hear(self, sound, before=None):
        """Gives (text, language). Both are empty when there is no speech in the recording, or none that can be understood."""
        speech = get_speech_timestamps(sound, VadOptions(threshold=0.5, min_speech_duration_ms=120, min_silence_duration_ms=400, speech_pad_ms=200))
        if not speech:
            return "", None
        sound = sound[speech[0]["start"]:speech[-1]["end"]]
        sound = sound * min(20.0, 0.7 / max(float(np.abs(sound).max()), 1e-4))  # quiet phones are brought up to a normal level
        seconds = len(sound) / RATE
        # The model is made for 30 seconds at once. A shorter window is several times faster, and the full one is the second try.
        first = min(FULL, max(SHORTEST, int(seconds * 100) + 200)) // 2 * 2
        with self.one:
            for window in dict.fromkeys((first, FULL)):
                heard, hindi, english = self.listen(sound, window)
                likely = ["hi"] if hindi >= CLEAR else ["en"] if english >= (CERTAIN if seconds <= BRIEF else CLEAR) else ["hi", "en"]
                if likely == ["hi"] and (text := self.better(sound)):
                    return settle(text, "hi")
                # A few words can be too short to tell, so both are written and the surer one is kept.
                tries = [(*self.write(heard, language, seconds), language) for language in likely]
                lean = lambda one: LEAN if seconds <= BRIEF and one[3] == before else 0
                # Nothing but Jain phrases, and not a guess from the word list.
                known = lambda one: one[1] > -0.5 and settle(one[0], "en")[1] == "hi"
                text, sure, stuck, language = max(tries, key=lambda one: (not one[2], known(one), one[1] + lean(one)))
                if not stuck and sure >= UNSURE:
                    break
            if language == "hi" and not known((text, sure)) and (better := self.better(sound)):
                return settle(better, "hi")
        if stuck or sure < GUESSED or MADE_UP.match(text) or not re.search(r"\w", text):
            return "", None
        return settle(text, language)

    def better(self, sound):
        return self.hindi.write(sound) if self.hindi else ""


class Handler(BaseHTTPRequestHandler):
    timeout = 15  # seconds for a recording to arrive
    ear: Ear
    places = threading.BoundedSemaphore(QUEUE)

    def answer(self, status, found=None):
        body = json.dumps(found, ensure_ascii=False).encode() if found else b""
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.answer(200 if self.path == "/health" else 404)

    def do_POST(self):
        kind = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
        size = self.headers.get("Content-Length", "")
        path, _, asked = self.path.partition("?")
        asked = {name: values[0] for name, values in parse_qs(asked).items()}
        before = asked.get("before") if asked.get("before") in ("hi", "en") else None
        if path != "/listen" or kind not in FORMATS or not size.isdigit() or not 0 < int(size) <= LARGEST:
            self.close_connection = True
            return self.answer(400)
        body = self.rfile.read(int(size))
        if not self.places.acquire(blocking=False):
            return self.answer(503)
        try:
            text, language = self.ear.hear(read(body, kind), before)
            self.answer(200, {"text": text, "language": language})
        except (av.FFmpegError, IndexError, ValueError):
            self.answer(400)
        except Exception as error:  # one bad recording must not stop the server, and its words stay out of the log
            print("A recording failed:", type(error).__name__, flush=True)
            self.answer(500)
        finally:
            self.places.release()

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    av.logging.set_level(av.logging.PANIC)
    voices = Path(os.environ["VOICE_DIR"])
    hindi = HindiWriter(voices) if os.environ.get("LISTEN_HINDI") == "maya" else None
    Handler.ear = Ear(voices / "listen", hindi)
    Handler.ear.hear(np.sin(np.arange(RATE) / 20).astype(np.float32))
    print(f"Ready on http://127.0.0.1:{PORT}, using the processor{', and Maya Transcribe for Hindi' if hindi and hindi.process else ''}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
