#!/usr/bin/env node
// snap.mjs - capture screenshots of the running game for feedback and sign-off
//
// Boots the game the same way the BDD steps do (open "/", wait for the game
// API and sprite atlas), optionally opens an overlay, and saves PNGs. Used by
// /feedback to show "how it looks now" and by build for before/after visual
// sign-off. Starts its own Vite dev server unless --url is given.
//
// Usage:
//   node scripts/snap.mjs                       game view at 1280x720
//   node scripts/snap.mjs --view all            game, map, and pack
//   node scripts/snap.mjs --view map --size 960x540
//   node scripts/snap.mjs --query look=b --label variant-b
//   node scripts/snap.mjs --url http://localhost:5173 --out docs/screenshots
//
// Views: game | map | pack | all; --title keeps the title screen. Output: ${TMPDIR:-/tmp}/arborea-snap/ unless --out.

import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const VIEWS = { game: [], map: ["m"], pack: ["i"] };
const viewArg = opt("--view", "game");
const views = viewArg === "all" ? Object.keys(VIEWS) : viewArg.split(",");
for (const v of views) {
  if (!VIEWS[v]) {
    console.error(`unknown view "${v}"; use ${Object.keys(VIEWS).join("|")}|all`);
    process.exit(2);
  }
}
const [width, height] = opt("--size", "1280x720").split("x").map(Number);
const outDir = resolve(opt("--out", join(process.env.TMPDIR || "/tmp", "arborea-snap")));
const label = opt("--label", "");
const query = opt("--query", "");
const port = Number(opt("--port", "5199"));
let baseUrl = opt("--url", "");

let server;
async function startServer() {
  // detached: own process group, so killing it also stops the vite child
  server = spawn("npx", ["vite", "--port", String(port), "--strictPort"], {
    cwd: REPO_ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  const url = `http://localhost:${port}`;
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(url)).ok) return url;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`dev server did not start on ${url}\n${log.slice(-800)}`);
}

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
mkdirSync(outDir, { recursive: true });

let browser;
try {
  if (!baseUrl) baseUrl = await startServer();
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  for (const view of views) {
    await page.goto(`${baseUrl}/${query ? `?${query}` : ""}`);
    await page.waitForFunction(() => Boolean(window.__arborea), null, { timeout: 30000 });
    await page
      .waitForFunction(() => window.__arborea?.snapshot?.().atlasReady === true, null, { timeout: 15000 })
      .catch(() => {});
    // Dismiss the title screen (Play) so the in-game view is captured.
    const title = page.locator("#title-screen");
    if (!args.includes("--title") && (await title.isVisible().catch(() => false))) {
      await page.keyboard.press("Enter");
      await title.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
    }
    for (const key of VIEWS[view]) await page.keyboard.press(key);
    await page.waitForTimeout(400); // let overlays and the first frames settle
    const name = [stamp, view, `${width}x${height}`, label].filter(Boolean).join("-") + ".png";
    const file = join(outDir, name);
    await page.screenshot({ path: file });
    console.log(file);
  }
  if (errors.length) console.error(`WARN page errors: ${errors.join(" | ")}`);
} catch (err) {
  console.error(`snap failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {}
  }
}
