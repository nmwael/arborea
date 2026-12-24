import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";

const testDir = defineBddConfig({
  features: "e2e/features/**/*.feature",
  steps: ["e2e/steps/**/*.ts", "e2e/support/fixtures.ts"],
  outputDir: ".features-gen",
});

// Each run gets its own output directory (workers inherit the env var), so two
// overlapping runs (agent, VS Code, gate) no longer delete each other's
// traces mid-test. Set PW_RUN_ID yourself to reuse a directory.
process.env.PW_RUN_ID ??= String(process.pid);

export default defineConfig({
  testDir,
  outputDir: `test-results/run-${process.env.PW_RUN_ID}`,
  fullyParallel: true,
  // The raycaster is CPU-bound; more than two headless browsers starve each
  // other on a 6-core devcontainer and cause spurious 30 s timeouts.
  workers: process.env.PW_WORKERS ? Number(process.env.PW_WORKERS) : 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1280, height: 720 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
