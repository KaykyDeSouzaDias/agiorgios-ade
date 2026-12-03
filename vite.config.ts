import path from "node:path";
import process from "node:process";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { policy } from "./scripts/gates/policy.ts";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },

  // Tauri: keep Rust errors visible and use a fixed port.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    ws: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },

  build: {
    // xterm.js alone is above the default 500 kB warning, and the build gate fails on warnings.
    chunkSizeWarningLimit: 1000,
  },

  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // Entry point and the xterm/Tauri bridge need a real WebView; they get end-to-end tests later.
      exclude: [
        "src/main.tsx",
        "src/vite-env.d.ts",
        "src/test-setup.ts",
        "src/features/terminals/TerminalPane.tsx",
        "**/*.test.{ts,tsx}",
      ],
      // Limits come from the gate policy so the tool and the gate never disagree.
      thresholds: policy.coverage,
    },
  },
});
