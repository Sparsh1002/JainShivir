# TinyASR + TinyLID C API (Telegram). Loads en and hi packs, detects language, then transcribes.
# Needs the shared library and model files from setup.ps1 in VOICE_DIR/tinyasr.
from __future__ import annotations

import ctypes
import gzip
import json
import os
import platform
from ctypes import (
    POINTER,
    c_char_p,
    c_float,
    c_int32,
    c_size_t,
    c_uint32,
    c_uint8,
    c_void_p,
)
from pathlib import Path

import numpy as np

RATE = 16_000
CANDIDATES = b"en,hi"
# Hindi pack: "hi" keeps Latin English words (Hinglish); "hi-Deva" forces Devanagari for everything.
HI_CODE = "hi"
EN_CODE = "en"


def _lib_name() -> str:
    system = platform.system()
    if system == "Windows":
        return "tinyasr.dll"
    if system == "Darwin":
        return "libtinyasr.dylib"
    return "libtinyasr.so"


def _read_bytes(path: Path) -> bytes:
    data = path.read_bytes()
    if path.suffix == ".gz" or data[:2] == b"\x1f\x8b":
        return gzip.decompress(data)
    return data


def _find_file(folder: Path, *names: str) -> Path:
    for name in names:
        for path in (folder / name, folder / f"{name}.gz"):
            if path.exists():
                return path
    raise FileNotFoundError(f"Missing {' or '.join(names)} in {folder}")


class Tiny:
    """One process loads both language packs once and reuses them for every recording."""

    def __init__(self, folder: Path, threads: int = 2):
        folder = Path(folder)
        lib_path = folder / _lib_name()
        if not lib_path.exists():
            raise FileNotFoundError(
                f"Missing {lib_path.name}. Run voice/setup.ps1 so TinyASR builds into {folder}."
            )
        self.lib = ctypes.CDLL(str(lib_path))
        self._bind()
        err = ctypes.create_string_buffer(512)
        vad_path = _find_file(folder, "silero_vad.onnx")
        vad = _read_bytes(vad_path)
        self._vad = (c_uint8 * len(vad)).from_buffer_copy(vad)

        self.en = self._load_pack(folder, "en-ru-uk.tzf", err)
        self.hi = self._load_pack(folder, "hi-mr-ur.tzf", err)
        for models in (self.en, self.hi):
            self.lib.tinyasr_set_threads(models, max(1, threads))

        lid_bytes = _read_bytes(_find_file(folder, "tinylid.bin"))
        lid_buf = (c_uint8 * len(lid_bytes)).from_buffer_copy(lid_bytes)
        self.lid = self.lib.tinylid_load(lid_buf, len(lid_bytes))
        if not self.lid:
            raise RuntimeError("tinylid failed to load")
        if self.lib.tinylid_set_vad(self.lid, self._vad, len(vad)) != 0:
            raise RuntimeError("tinylid could not use Silero VAD")
        self.lib.tinylid_set_threads(self.lid, max(1, threads))

        self.hint = {
            EN_CODE: (
                "Jai Jinendra. Jain dharma: samayik, pratikraman, Navkar mantra, "
                "Tirthankar, Mahavir Swami, Anumodana, muhpatti, Paryushan, Samvatsari, "
                "ahimsa, karma, moksha, Sadhu ji."
            ),
            HI_CODE: (
                "जय जिनेन्द्र। जैन धर्म: सामायिक, प्रतिक्रमण, नवकार मंत्र, "
                "तीर्थंकर, महावीर स्वामी, अनुमोदना, मुहपत्ती, पर्युषण, संवत्सरी, "
                "अहिंसा, कर्म, मोक्ष, साधु जी।"
            ),
        }
        self.brief = {
            EN_CODE: "Jai Jinendra. Namo Arihantanam. Michhami Dukkadam. Why? Tell me more.",
            HI_CODE: "जय जिनेन्द्र। णमो अरिहंताणं। मिच्छामि दुक्कडं। क्यों? और बताइए।",
        }

    def _load_pack(self, folder: Path, name: str, err) -> c_void_p:
        path = _find_file(folder, name)
        # Prefer path load so the packed file is not held twice in RAM.
        if path.suffix != ".gz" and not path.name.endswith(".tzf.gz"):
            models = self.lib.tinyasr_load_file(str(path).encode(), str(_find_file(folder, "silero_vad.onnx")).encode(), err, 512)
            if models:
                return models
        asr = _read_bytes(path)
        buf = (c_uint8 * len(asr)).from_buffer_copy(asr)
        models = self.lib.tinyasr_load(buf, len(asr), self._vad, len(self._vad), err, 512)
        if not models:
            raise RuntimeError(f"tinyasr failed to load {name}: {err.value.decode(errors='replace')}")
        return models

    def _bind(self) -> None:
        L = self.lib
        L.tinyasr_load.restype = c_void_p
        L.tinyasr_load.argtypes = [POINTER(c_uint8), c_size_t, POINTER(c_uint8), c_size_t, c_char_p, c_size_t]
        L.tinyasr_load_file.restype = c_void_p
        L.tinyasr_load_file.argtypes = [c_char_p, c_char_p, c_char_p, c_size_t]
        L.tinyasr_free.argtypes = [c_void_p]
        L.tinyasr_set_threads.argtypes = [c_void_p, c_uint32]
        L.tinyasr_file_new.restype = c_void_p
        L.tinyasr_file_new.argtypes = [c_void_p, c_char_p, c_uint32, c_char_p, c_size_t]
        L.tinyasr_file_set_context.argtypes = [c_void_p, c_char_p, c_char_p, c_char_p, c_float]
        L.tinyasr_file_push.argtypes = [c_void_p, POINTER(c_float), c_size_t]
        L.tinyasr_file_finish.argtypes = [c_void_p]
        L.tinyasr_file_next.restype = c_char_p
        L.tinyasr_file_next.argtypes = [c_void_p]
        L.tinyasr_file_free.argtypes = [c_void_p]
        L.tinylid_load.restype = c_void_p
        L.tinylid_load.argtypes = [POINTER(c_uint8), c_size_t]
        L.tinylid_free.argtypes = [c_void_p]
        L.tinylid_set_vad.restype = c_int32
        L.tinylid_set_vad.argtypes = [c_void_p, POINTER(c_uint8), c_size_t]
        L.tinylid_set_threads.argtypes = [c_void_p, c_uint32]
        L.tinylid_num_languages.restype = c_uint32
        L.tinylid_num_languages.argtypes = [c_void_p]
        L.tinylid_language.restype = c_char_p
        L.tinylid_language.argtypes = [c_void_p, c_uint32]
        L.tinylid_predict.restype = c_int32
        L.tinylid_predict.argtypes = [c_void_p, POINTER(c_float), c_size_t, c_uint32, c_int32, POINTER(c_float)]
        L.tinylid_restrict.restype = c_int32
        L.tinylid_restrict.argtypes = [c_void_p, POINTER(c_float), c_char_p, POINTER(c_float)]
        L.tinylid_speech.restype = ctypes.c_int64
        L.tinylid_speech.argtypes = [c_void_p, POINTER(c_float), c_size_t, POINTER(c_float)]
        self._has_detect = hasattr(L, "tinylid_detect")
        if self._has_detect:
            L.tinylid_detect.restype = c_int32
            L.tinylid_detect.argtypes = [
                c_void_p,
                POINTER(c_float),
                c_size_t,
                c_char_p,
                c_char_p,
                c_size_t,
                POINTER(c_float),
            ]

    def detect(self, pcm) -> tuple[str | None, float]:
        """Returns (en|hi|None, confidence). None means no speech."""
        n = len(pcm)
        if n < RATE // 20:
            return None, 0.0
        samples = np.ascontiguousarray(pcm, dtype=np.float32)
        buf = samples.ctypes.data_as(POINTER(c_float))
        if self._has_detect:
            lang = ctypes.create_string_buffer(32)
            chance = c_float(0)
            ok = self.lib.tinylid_detect(self.lid, buf, n, CANDIDATES, lang, 32, ctypes.byref(chance))
            if ok != 1:
                return None, 0.0
            code = lang.value.decode()
            return (EN_CODE if code.startswith("en") else HI_CODE), float(chance.value)
        # Older shared libraries: speech VAD -> predict -> restrict to en,hi.
        spoken = np.empty(n, dtype=np.float32)
        kept = int(self.lib.tinylid_speech(self.lid, buf, n, spoken.ctypes.data_as(POINTER(c_float))))
        if kept < RATE // 20:
            return None, 0.0
        count = int(self.lib.tinylid_num_languages(self.lid))
        probs = (c_float * count)()
        out = (c_float * count)()
        if self.lib.tinylid_predict(self.lid, spoken.ctypes.data_as(POINTER(c_float)), kept, RATE, 0, probs) != 0:
            return None, 0.0
        if self.lib.tinylid_restrict(self.lid, probs, CANDIDATES, out) != 0:
            return None, 0.0
        best_i, best_p = -1, -1.0
        for i in range(count):
            code = self.lib.tinylid_language(self.lid, i).decode()
            if not (code.startswith("en") or code == "hi" or code.startswith("hi")):
                continue
            p = float(out[i])
            if p > best_p:
                best_i, best_p = i, p
        if best_i < 0 or best_p <= 0:
            return None, 0.0
        code = self.lib.tinylid_language(self.lid, best_i).decode()
        return (EN_CODE if code.startswith("en") else HI_CODE), best_p

    def write(self, pcm, language: str, seconds: float) -> str:
        """Transcribe mono float32 PCM already known to be language."""
        models = self.en if language == EN_CODE else self.hi
        code = EN_CODE if language == EN_CODE else HI_CODE
        err = ctypes.create_string_buffer(512)
        # Beam 1 is greedy and fastest; good for short questions on phones/laptops.
        handle = self.lib.tinyasr_file_new(models, code.encode(), 1, err, 512)
        if not handle:
            raise RuntimeError(err.value.decode(errors="replace") or "tinyasr_file_new failed")
        try:
            hint = (self.brief if seconds <= 2.4 else self.hint)[code]
            self.lib.tinyasr_file_set_context(handle, hint.encode("utf-8"), None, None, 1.5)
            samples = np.ascontiguousarray(pcm, dtype=np.float32)
            n = len(samples)
            buf = samples.ctypes.data_as(POINTER(c_float))
            self.lib.tinyasr_file_push(handle, buf, n)
            self.lib.tinyasr_file_finish(handle)
            parts: list[str] = []
            while True:
                raw = self.lib.tinyasr_file_next(handle)
                if not raw:
                    break
                for word in json.loads(raw.decode("utf-8")):
                    text = word.get("text", "")
                    if text:
                        parts.append(text)
            return " ".join(parts).strip()
        finally:
            self.lib.tinyasr_file_free(handle)
