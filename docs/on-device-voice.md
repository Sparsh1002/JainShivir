# On-device voice (TinyASR + Mithi)

Guide for what shipped in the client voice work: goals, behaviour, storage, voices, files, and how to maintain it.

## Goals (done)

1. **Speak and listen on the device** in AI chat (no Python listen/speak servers for the web app).
2. **Download models once**, store them for a long time, and **never re-prompt** while the same model set is intact.
3. **Warm models when AI chat opens**, so Speak / Listen is not waiting on first load.
4. **Fast TTS**: stream chunks, short natural breaths, ~10 minute PCM replay cache.
5. **Aaj ki gatha and changing text → TTS**; **only Navkar mantra stays pre-recorded**.
6. **Settings voices**: woman (default) and man only. **Sadhu ji → man**, **Sadhvi ji → woman** in chat.

## User-facing behaviour

### First open of AI chat

- If models are **missing**: show the download / setup screen (Skip still opens chat and continues in the background).
- If models are **already on disk**: open chat immediately; boot ASR + TTS in the background.
- Message **“आवाज़ तैयार हो रही है”** means voice is still warming or downloading — after a successful warm, Speak should not sit on that delay.

### After models are installed

- Recognition (TinyASR) and speaking (Mithi) run in the browser.
- Replaying the same text within ~10 minutes uses an in-memory PCM cache (no re-synthesis).
- Corrupt or truncated files are detected, deleted, and re-fetched quietly when possible.

### Voices

| Surface | Voice |
|--------|--------|
| Settings default | Woman |
| Settings options | Woman, Man only (no device / system list) |
| Gatha, quizzes, Navkar jaap, other non-chat read-aloud | Settings choice |
| AI chat — Sadhu ji | Man |
| AI chat — Sadhvi ji | Woman |
| Navkar mantra clip | Pre-recorded MP3 under `/audio/v6/{woman\|man}/` |

## Storage and “do we download again?”

| Layer | Role |
|-------|------|
| **OPFS** (`voice-models/`) | Durable home for model bytes |
| **Cache Storage** (`jain-voice-models-v2`) | Fast mirror only; SW must not delete `jain-voice*` / `jain-mithi*` |
| **localStorage** | Ready / skip / inventory flags for the current manifest + content stamp |
| **`navigator.storage.persist()`** | Ask the browser to keep site data until the user clears it |

**Storage key shape:** `v2.<contentStamp>:<assetId>`

- `VOICE_MANIFEST_VERSION` (`v2`) — bump when packing layout changes.
- **Content stamp** — hash of every asset URL + size estimate. Changing a model URL forces a new key set even if you forget to bump the version.
- Legacy keys `v2:<assetId>` are still read and **promoted** to the stamped key (no fake full re-download).

**Integrity:** size floors + magic bytes (WASM `\0asm`, JSON `{`/`[`, NPY header, etc.). Bad copies → remove → re-fetch.

**When the user is prompted again:** only first install, or cleared site data, or a real content-stamp / manifest change. Intact packs → no download gate.

## Architecture (frontend)

```
frontend/app/_voice/
  manifest.ts           # Asset URLs, version, groups (ASR / TTS)
  asset-integrity.ts    # looksIntact, fingerprint, content stamp
  storage-adapter.ts    # OPFS-first + Cache mirror, prune old versions
  model-store.ts        # ensure / missing / inventory / ready flags
  warm-voice.ts         # Shared warm of ASR+TTS
  use-voice-setup.ts    # Chat gate: download UI vs silent boot
  voice-client.ts       # Singleton ASR + TTS engines
  asr-session.ts        # TinyASR worker session
  tts-session.ts        # Mithi worker session
  client-microphone.ts  # Mic → ASR
  spoken-language.ts    # en / hi preference from text + LID
  speech-audio-cache.ts # ~10 min PCM cache for TTS replay
  progress.ts           # Download / load progress events

frontend/public/voice/  # Runtime workers, ORT wasm, espeak, mithi_*.zip
frontend/public/audio/v6/  # Navkar only (woman + man)
```

Chat wiring lives in `use-voice.ts`, `companion.tsx`, `speech.ts`, `voices.ts`, `voice-setup.tsx`.

## What is pre-recorded vs TTS

| Content | Source |
|---------|--------|
| Navkar mantra | `/audio/v6/` MP3s + `recorded.json` + `navkar-times.json` |
| Aaj ki gatha (+ meaning) | TTS |
| AI chat answers | TTS (teacher gender) |
| Quizzes / settings sample | TTS (settings gender) |

Generators: `frontend/scripts/voice-texts.mjs` (Navkar only), `make-voice.mjs`, `prune-recordings.mjs`.

## Maintenance tasks

1. **Change a model URL or pin**  
   Edit `frontend/app/_voice/manifest.ts`. Content stamp changes automatically. Users download the new set once; old OPFS/Cache entries prune after a full install.

2. **Bump packing layout**  
   Raise `VOICE_MANIFEST_VERSION` in `manifest.ts`.

3. **Re-record Navkar**  
   From `frontend/`: `node scripts/make-voice.mjs`  
   Then `node scripts/prune-recordings.mjs` so only wanted clips remain.

4. **Do not put large downloaded model packs in git**  
   ASR/TTS ONNX/TZF packs are fetched at runtime into OPFS.  
   **Do** keep `frontend/public/voice/**` (workers, ORT wasm, `mithi_en.zip`, `mithi_py.zip`).  
   `.gitignore` allows `!frontend/public/voice/**/*.zip` so those packs are not ignored.

5. **Service worker**  
   `frontend/public/reminders-worker.js` must continue to skip deleting `jain-voice*` / `jain-mithi*` caches.

## Tests (frontend)

```powershell
cd frontend
node --test test/model-store.test.mjs test/asset-integrity.test.mjs test/speech-audio-cache.test.mjs test/voice-client.test.mjs test/client-voice-path.test.mjs test/daily.test.mjs test/companion.test.mjs test/teacher.test.mjs
npm run typecheck
```

## Related product polish in the same effort

- Continuous listen until Send / Done / Cancel (no auto-stop on short silence alone for the chat mic path).
- Dup spoken-text fixes (`speech-results`, `spoken-draft`).
- Nested chat scroll vs homepage (Lenis / smooth-scroll).
- Settings: only woman / man reading voices; default woman.

## Attribution

See `frontend/public/voice/NOTICE.md` (Apache-2.0 for vendored pieces as listed there).

## Out of scope / not in this pack

- Server-side Maya / old `voice/*.py` listen-speak path for the web app (removed or replaced by client voice).
- Shipping multi‑GB model blobs inside the git repo (they download once per device).
