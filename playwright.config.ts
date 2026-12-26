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

// One dev-server port per checkout. A fixed 5173 with reuseExistingServer meant a worktree's tests silently ran
// against whichever checkout's dev server was already up (a stale one gave a false green gate). Override with PW_PORT.
const port = Number(process.env.PW_PORT) || 5200 + (Array.from(process.cwd()).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 700);
const baseURL = `http://localhost:${port}`;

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
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1280, height: 720 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx vite --host 0.0.0.0 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
