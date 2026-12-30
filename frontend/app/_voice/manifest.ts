/**
 * Versioned asset list for on-device TinyASR + Mithi.
 * Bump `VOICE_MANIFEST_VERSION` when the packing layout changes.
 * Storage keys also include an automatic content stamp of every URL — so swapping a
 * model URL re-downloads that set even if you forget to bump the version.
 */

export const VOICE_MANIFEST_VERSION = "v2";

// Pin TinyASR web builds to a commit (not @main) so WASM does not change under users.
const TINYASR_COMMIT = "c2e03f26442ab2e4b9e14c3919a85eede2f86d84";
const TINYASR_WEB = `https://cdn.jsdelivr.net/gh/dkaraush/tinyasr@${TINYASR_COMMIT}/web`;
const TINYASR_MODELS = "https://dkaraush.github.io/tinyasr/models";
const MITHI_ONNX = "https://huggingface.co/Oomni/mithi-v1-edge/resolve/main/onnx";

export type VoiceAssetId =
  | "tinyasr.wasm"
  | "tinyasr-relaxed.wasm"
  | "tinyasr-mt.wasm"
  | "tinyasr-mt-relaxed.wasm"
  | "tinylid.bin"
  | "silero_vad.onnx"
  | "en-ru-uk.tzf"
  | "hi-mr-ur.tzf"
  | "mithi.bert.onnx"
  | "mithi.decoder.onnx"
  | "mithi.writer_kv.onnx"
  | "mithi.writer_mem.onnx"
  | "mithi.reader.onnx"
  | "mithi.depth.bin"
  | "mithi.spiece.model"
  | "mithi.old2new.npy"
  | "mithi.depth.json"
  | "mithi.voices.json"
  | "mithi.mithi.json";

export type VoiceAsset = {
  id: VoiceAssetId;
  /** Absolute fetch URL (gzipped when url ends with .gz). */
  url: string;
  /** Rough uncompressed size for progress UI. */
  bytes: number;
  group: "asr-core" | "asr-en" | "asr-hi" | "tts";
};

export const VOICE_ASSETS: Record<VoiceAssetId, VoiceAsset> = {
  "tinyasr.wasm": { id: "tinyasr.wasm", url: `${TINYASR_WEB}/tinyasr.wasm`, bytes: 886_000, group: "asr-core" },
  "tinyasr-relaxed.wasm": { id: "tinyasr-relaxed.wasm", url: `${TINYASR_WEB}/tinyasr-relaxed.wasm`, bytes: 881_000, group: "asr-core" },
  "tinyasr-mt.wasm": { id: "tinyasr-mt.wasm", url: `${TINYASR_WEB}/tinyasr-mt.wasm`, bytes: 940_000, group: "asr-core" },
  "tinyasr-mt-relaxed.wasm": { id: "tinyasr-mt-relaxed.wasm", url: `${TINYASR_WEB}/tinyasr-mt-relaxed.wasm`, bytes: 935_000, group: "asr-core" },
  "tinylid.bin": { id: "tinylid.bin", url: `${TINYASR_MODELS}/tinylid.bin.gz`, bytes: 4_000_000, group: "asr-core" },
  "silero_vad.onnx": { id: "silero_vad.onnx", url: `${TINYASR_MODELS}/silero_vad.onnx.gz`, bytes: 2_000_000, group: "asr-core" },
  "en-ru-uk.tzf": { id: "en-ru-uk.tzf", url: `${TINYASR_MODELS}/en-ru-uk.tzf.gz`, bytes: 35_000_000, group: "asr-en" },
  "hi-mr-ur.tzf": { id: "hi-mr-ur.tzf", url: `${TINYASR_MODELS}/hi-mr-ur.tzf.gz`, bytes: 33_000_000, group: "asr-hi" },
  "mithi.bert.onnx": { id: "mithi.bert.onnx", url: `${MITHI_ONNX}/bert.onnx.gz`, bytes: 10_500_000, group: "tts" },
  "mithi.decoder.onnx": { id: "mithi.decoder.onnx", url: `${MITHI_ONNX}/decoder.onnx.gz`, bytes: 17_800_000, group: "tts" },
  "mithi.writer_kv.onnx": { id: "mithi.writer_kv.onnx", url: `${MITHI_ONNX}/writer_kv.onnx.gz`, bytes: 2_800_000, group: "tts" },
  "mithi.writer_mem.onnx": { id: "mithi.writer_mem.onnx", url: `${MITHI_ONNX}/writer_mem.onnx.gz`, bytes: 380_000, group: "tts" },
  "mithi.reader.onnx": { id: "mithi.reader.onnx", url: `${MITHI_ONNX}/reader.onnx.gz`, bytes: 2_500_000, group: "tts" },
  "mithi.depth.bin": { id: "mithi.depth.bin", url: `${MITHI_ONNX}/depth.bin.gz`, bytes: 1_000_000, group: "tts" },
  "mithi.spiece.model": { id: "mithi.spiece.model", url: `${MITHI_ONNX}/spiece.model.gz`, bytes: 2_200_000, group: "tts" },
  "mithi.old2new.npy": { id: "mithi.old2new.npy", url: `${MITHI_ONNX}/old2new.npy.gz`, bytes: 250_000, group: "tts" },
  "mithi.depth.json": { id: "mithi.depth.json", url: `${MITHI_ONNX}/depth.json`, bytes: 9_000, group: "tts" },
  "mithi.voices.json": { id: "mithi.voices.json", url: `${MITHI_ONNX}/voices.json`, bytes: 27_000, group: "tts" },
  "mithi.mithi.json": { id: "mithi.mithi.json", url: `${MITHI_ONNX}/mithi.json`, bytes: 1_000, group: "tts" },
};

export const ASR_CORE_IDS: VoiceAssetId[] = [
  "tinyasr.wasm", "tinyasr-relaxed.wasm", "tinyasr-mt.wasm", "tinyasr-mt-relaxed.wasm",
  "tinylid.bin", "silero_vad.onnx",
];
export const ASR_EN_IDS: VoiceAssetId[] = ["en-ru-uk.tzf"];
export const ASR_HI_IDS: VoiceAssetId[] = ["hi-mr-ur.tzf"];
export const TTS_IDS: VoiceAssetId[] = [
  "mithi.bert.onnx", "mithi.decoder.onnx", "mithi.writer_kv.onnx", "mithi.writer_mem.onnx",
  "mithi.reader.onnx", "mithi.depth.bin", "mithi.spiece.model", "mithi.old2new.npy",
  "mithi.depth.json", "mithi.voices.json", "mithi.mithi.json",
];

export const EN_PACK = "en-ru-uk.tzf";
export const HI_PACK = "hi-mr-ur.tzf";
