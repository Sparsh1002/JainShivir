# Speaks new text live, such as answers in the chat. The API asks this server, and phones never reach it directly.
#   $env:VOICE_DIR = "C:\\path\\to\\voice"
#   env\Scripts\python.exe voice\serve.py
# POST /speak {"text": "...", "lang": "hi" or "en", "voice": "woman" or "man"} answers with an MP3. GET /health answers when it is ready.
# With "stream": true the sound is sent while it is still being made, as mu-law at 24 kHz, one byte for each sample. A cut connection
# means that the sentence is not complete. "place" is the number of the sentence in its answer: the first sentences go first.
# On Intel graphics it uses the quick graphs from convert.py. Without them it uses PyTorch, which sends each sentence when it is finished.
import io, itertools, json, os, queue, select, socket, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
import soundfile

RATE, FRAME_MS = 24_000, 80
VOICES = {"woman": "Vaidehi", "man": "Siddhant"}
PORT = int(os.environ.get("VOICE_PORT", "4010"))
LONGEST = 400
MOST_WAITING = 64
# A sentence may take as long as it needs while the voice is getting on. Only a voice that stands still is given up.
STUCK = 30
LEVEL = 2.17  # brings both voices to the loudness of the recordings
QUIET, BEFORE, AFTER = 0.01, RATE // 25, RATE // 8


class Listener:
    """One sentence for one person. The engine puts sound in, and the connection takes it out."""

    def __init__(self, stream):
        self.stream, self.parts = stream, queue.Queue()
        self.line, self.held, self.kept, self.begun, self.open = None, [], np.zeros(0, np.float32), False, False

    def hear(self, sound, last):
        """Drops the silence at both ends. Silence inside the sentence is passed on once more speech follows."""
        self.kept = np.concatenate([self.kept, np.asarray(sound, np.float32) * LEVEL])
        loud = np.flatnonzero(np.abs(self.kept) > QUIET * LEVEL)
        if len(loud):
            start, stop = 0 if self.begun else max(0, loud[0] - BEFORE), loud[-1] + (AFTER if last else 1)
            self.begun = True
            self.held.append(self.kept[start:stop])
            self.kept = self.kept[stop:]
        if last:
            self.parts.put(self.held if self.begun else [])
            self.parts.put(None)
        elif self.stream and self.held and self.can_start():
            self.parts.put(self.held)
            self.held = []

    def can_start(self):
        """Holds the first sound back until the rest can be made while it plays, so nobody hears a hole in a sentence."""
        if not self.open:
            made, step = len(self.line.codes), engine.step_ms * 1.2
            self.open = made >= 1.1 * self.line.expected * (1 - FRAME_MS / max(FRAME_MS, step)) + 3
        return self.open


def soften(sound):
    """Loud peaks are rounded off."""
    size = np.abs(sound)
    return np.where(size > 0.8, np.sign(sound) * (0.8 + 0.18 * np.tanh((size - 0.8) / 0.18)), sound)


def to_mp3(sound):
    file = io.BytesIO()
    soundfile.write(file, soften(sound), RATE, format="MP3")
    return file.getvalue()


def to_mulaw(sound):
    value = np.clip(soften(sound) * 32_768, -32_635, 32_635).astype(np.int32)
    size = np.abs(value) + 132
    step = np.floor(np.log2(size)).astype(np.int32) - 7
    return (~((value < 0) * 128 | step << 4 | (size >> step + 3) & 15) & 255).astype(np.uint8).tobytes()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def answer(self, status, body=b"", kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.answer(200 if self.path == "/health" else 404)

    def gone(self):
        if not select.select([self.connection], [], [], 0)[0]:
            return False
        try:
            return not self.connection.recv(1, socket.MSG_PEEK)
        except OSError:
            return True

    def sound(self, listener):
        """The parts as they arrive. Stops with TimeoutError when the voice stands still, or when the person has left."""
        asked = time.monotonic()
        while True:
            try:
                part = listener.parts.get(timeout=0.25)
            except queue.Empty:
                if self.gone() or time.monotonic() - max(asked, engine.moved) > STUCK:
                    raise TimeoutError from None
                continue
            if part is None:
                return
            yield from part

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            asked = json.loads(self.rfile.read(size)) if 0 < size < 8_000 else {}
            text = " ".join(str(asked["text"]).split())
            lang, voice, place = asked["lang"], VOICES[asked["voice"]], int(asked.get("place", 0))
            if self.path != "/speak" or lang not in ("hi", "en") or not 0 < len(text) <= LONGEST:
                raise ValueError
        except (KeyError, TypeError, ValueError):
            return self.answer(400)
        if engine.waiting.qsize() >= MOST_WAITING:
            return self.answer(503)
        listener = Listener(asked.get("stream") is True)
        listener.line = line = engine.line(text, lang, voice, listener.hear)
        engine.waiting.put((place, next(turn), line))
        begun = False
        try:
            if not listener.stream:
                sound = list(self.sound(listener))
                return self.answer(200, to_mp3(np.concatenate(sound)), "audio/mpeg") if sound else self.answer(503)
            for part in self.sound(listener):
                if not begun:
                    begun = True
                    self.send_response(200)
                    self.send_header("Content-Type", "audio/x-mulaw")
                    self.send_header("Transfer-Encoding", "chunked")
                    self.end_headers()
                body = to_mulaw(part)
                self.wfile.write(b"%x\r\n%b\r\n" % (len(body), body))
            if not begun:
                return self.answer(503)
            self.wfile.write(b"0\r\n\r\n")
        except TimeoutError:
            self.close_connection = True
            if not begun and not self.gone():
                self.answer(503)
        except OSError:  # the person has left
            self.close_connection = True
        finally:
            line.left = True

    def log_message(self, *_):  # the text people listen to stays out of the log
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 128  # an answer opens up to eight connections at once
    daemon_threads = True


def full_speed():
    """Windows saves power on programs without a window, which makes the voice slower."""
    if os.name == "nt":
        import ctypes
        system = ctypes.WinDLL("kernel32")
        system.GetCurrentProcess.restype = ctypes.c_void_p
        me, wish = ctypes.c_void_p(system.GetCurrentProcess()), (ctypes.c_ulong * 3)(1, 5, 0)  # neither slower cores nor coarse timers
        system.SetProcessInformation(me, 4, wish, ctypes.sizeof(wish))
        system.SetPriorityClass(me, 0x8000)  # above normal


def load():
    if (Path(os.environ["VOICE_DIR"]) / "fast" / "backbone-int8.xml").exists():
        from quick import Quick
        return Quick()
    from maya import Whole
    return Whole()


if __name__ == "__main__":
    full_speed()
    turn = itertools.count()
    engine = load()
    done = threading.Event()  # the first sentence is always slow
    engine.waiting.put((0, next(turn), engine.line("नमस्ते।", "hi", VOICES["woman"], lambda _, last: last and done.set())))
    threading.Thread(target=engine.run, daemon=True).start()
    done.wait()
    print(f"Ready on http://127.0.0.1:{PORT}, using {type(engine).__name__}", flush=True)
    Server(("127.0.0.1", PORT), Handler).serve_forever()
