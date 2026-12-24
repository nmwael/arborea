import { defineConfig } from "vitest/config";

// Lightweight frontend test layer: Vitest + happy-dom virtual DOM.
// Complements the heavy Playwright/Chromium e2e layer in e2e/features.
export default defineConfig({
  test: {
    globals: true,
    environment: "happy-dom",
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 59,
        statements: 70,
      },
    },
  },
});