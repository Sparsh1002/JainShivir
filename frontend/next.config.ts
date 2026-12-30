import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  // COOP/COEP so SharedArrayBuffer works for threaded TinyASR / ORT when hosting honors these
  // headers (next dev does; static hosts must set them too). Without isolation, single-thread WASM is used.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
        ],
      },
    ];
  },
};

export default config;
