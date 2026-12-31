# Third-party voice software

This folder vendors browser builds used for on-device speech.

## TinyASR / TinyLID

- Project: https://github.com/dkaraush/tinyasr
- License: Apache License 2.0
- Use: WebAssembly recognizer (`asr.worker.js`, `lid.worker.js`, `threads.js`, `helper.js`) adapted from the upstream web demo. Model packs (`.tzf`, `tinylid.bin`, Silero VAD) are downloaded on first use from the TinyASR distribution.

## Mithi v1 Edge

- Model: https://huggingface.co/Oomni/mithi-v1-edge
- Browser demo: https://huggingface.co/spaces/Oomni/mithi-tiny-demo
- License: Apache License 2.0
- Use: `worker.mjs`, `engine.mjs`, `decoder_worker.mjs`, `espeak_g2p.mjs`, and `vendor/` (espeak-ng, onnxruntime-web glue) adapted from the official browser pipeline. ONNX graphs are downloaded on first use from the model card. Malini / Satvik voices cover Hindi and Indian English on-device.

## Other runtime downloads

- onnxruntime-web WASM (jsDelivr / npm), MIT
- Pyodide (jsDelivr), MPL-2.0

See each project’s LICENSE for the full text.
