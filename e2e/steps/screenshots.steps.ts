import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { pressGameKey } from "../support/game";
import * as fs from "node:fs";
import * as path from "node:path";

const { Given, When, Then } = createBdd(test);

const SCREENSHOT_DIR = path.join(process.cwd(), "docs/screenshots");

// Read a PNG's IHDR width/height so the capture step can report them.
function pngDimensions(file: string): { width: number; height: number } {
  const buf = fs.readFileSync(file);
  if (buf.length < 24 || buf.toString("ascii", 0, 8) !== "\x89PNG\r\n\x1a\n") {
    throw new Error(`not a PNG: ${file}`);
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

Given("the game is loaded at 1280 by 720", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await expect(page.locator("#game")).toBeVisible();
  await page.waitForFunction(() => Boolean((window as { __arborea?: unknown }).__arborea));
  await page.waitForFunction(
    () =>
      (window as { __arborea?: { snapshot(): { atlasReady: boolean } } }).__arborea
        ?.snapshot()
        .atlasReady === true,
  );
  // Let the first atlas-backed frame paint before anything is captured.
  await page.waitForTimeout(100);
});

Given("the run has started", async ({ page }) => {
  // Dismiss the title screen (Enter on the Play button) so the canvas view
  // underneath is visible. The game's window keydown listener starts the run.
  await pressGameKey(page, "Enter");
  await expect(page.locator("#title-screen")).toHaveAttribute("hidden");
  await page.waitForTimeout(100);
});

When("I press the {string} key", async ({ page }, key: string) => {
  await pressGameKey(page, key);
  // Give the frame loop a chance to repaint with the new overlay state.
  await page.waitForTimeout(100);
});

Then("I capture the view as {string}", async ({ page }, name: string) => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const file = path.join(SCREENSHOT_DIR, name);
  await page.screenshot({ path: file, fullPage: false });
  const { width, height } = pngDimensions(file);
  test.info().annotations.push({
    type: "screenshot",
    description: `${name}: ${width}x${height}`,
  });
  console.log(`captured ${name}: ${width}x${height}`);
});
