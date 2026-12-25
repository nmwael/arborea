import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { snapshot } from "../support/game";

const { Given, When, Then } = createBdd(test);

Given(
  "I open the Arborea game at {int} by {int}",
  async ({ page }, width: number, height: number) => {
    await page.setViewportSize({ width, height });
    // Half-resolution internal canvas: same layout, ~3x cheaper raycasting.
    await page.goto("/?renderScale=0.5");
    await expect(page.locator("#game")).toBeVisible();
    await page.waitForFunction(() => Boolean((window as { __arborea?: unknown }).__arborea));
  },
);

Given("the sprite atlas has loaded", async ({ page }) => {
  await page.waitForFunction(
    () =>
      (window as { __arborea?: { snapshot(): { atlasReady: boolean } } }).__arborea?.snapshot()
        .atlasReady === true,
  );
});

Given("I am at the Saltwatch start facing east", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.x).toBeCloseTo(1.5, 1);
  expect(state.y).toBeCloseTo(1.5, 1);
  expect(state.dir).toBeCloseTo(0, 1);
});

When("I hold {string} for {int} milliseconds", async ({ page }, key: string, ms: number) => {
  await page.keyboard.down(toPlaywrightKey(key));
  await page.waitForTimeout(ms);
  await page.keyboard.up(toPlaywrightKey(key));
});

// Playwright expects capitalized arrow key names ("ArrowLeft"), while our
// handler lowercases event.key. Map the player-friendly lowercase names.
function toPlaywrightKey(key: string): string {
  const map: Record<string, string> = {
    arrowleft: "ArrowLeft",
    arrowright: "ArrowRight",
    arrowup: "ArrowUp",
    arrowdown: "ArrowDown",
  };
  return map[key] ?? key;
}

When("I press {string}", async ({ page }, key: string) => {
  await page.keyboard.press(toPlaywrightKey(key));
});

When("I walk to the Saltglass shard and interact", async ({ page }) => {
  // Step movement: press W repeatedly until within reach of Saltglass (x=3.5).
  // Each press is followed by an in-page wait for the step to land, so a key
  // pressed mid-animation is not silently dropped when the machine is busy.
  for (let attempt = 0; attempt < 8; attempt++) {
    const before = await snapshot(page);
    if (before.x > 2.55) break;
    await page.keyboard.press("w");
    await page
      .waitForFunction(
        (bx) => ((window as { __arborea?: { snapshot(): { x: number } } }).__arborea?.snapshot().x ?? bx) !== bx,
        before.x,
        { timeout: 4000 },
      )
      .catch(() => undefined);
  }
  expect((await snapshot(page)).x, "could not reach the Saltglass shard").toBeGreaterThan(2.55);
  await page.keyboard.press("Space");
});

When("I resize the window to {int} by {int}", async ({ page }, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(100);
});

Then("my position has moved east", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.x).toBeGreaterThan(1.8);
  expect(Math.abs(state.y - 1.5)).toBeLessThan(0.1);
});

Then("my position has moved west", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.x).toBeLessThan(1.4);
  expect(Math.abs(state.y - 1.5)).toBeLessThan(0.1);
});

Then("my facing has turned left", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.dir).toBeLessThan(-0.1);
});

Then("my facing has turned right", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.dir).toBeGreaterThan(0.1);
});

Then("my position is still at the Saltwatch start", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.x).toBeCloseTo(1.5, 1);
  expect(state.y).toBeCloseTo(1.5, 1);
});

Then("my position is at {float} by {float}", async ({ page }, x: number, y: number) => {
  const state = await snapshot(page);
  expect(state.x).toBeCloseTo(x, 1);
  expect(state.y).toBeCloseTo(y, 1);
});

Then("I am still standing on a floor tile", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.standingOnFloor).toBe(true);
});

Then("the visible sprites include {string}", async ({ page }, id: string) => {
  const state = await snapshot(page);
  expect(state.visibleSprites).toContain(id);
});

Then("the visible sprites do not include {string}", async ({ page }, id: string) => {
  const state = await snapshot(page);
  expect(state.visibleSprites).not.toContain(id);
});

Then("the scene reports {string} as present but occluded", async ({ page }, id: string) => {
  const state = await snapshot(page);
  expect(state.sprites).toContain(id);
  expect(state.visibleSprites).not.toContain(id);
});

Then("the canvas shows sprite colours in the viewport", async ({ page }) => {
  const hits = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("#game");
    if (!canvas) return 0;

    const targets = [
      [168, 130, 58],
      [214, 178, 94],
      [79, 133, 133],
      [199, 224, 216],
    ];

    const countHits = (data: Uint8ClampedArray | Uint8Array): number => {
      let count = 0;
      for (let index = 0; index < data.length; index += 4) {
        if (data[index + 3] < 255) continue;
        for (const [red, green, blue] of targets) {
          if (
            Math.abs(data[index] - red) <= 2 &&
            Math.abs(data[index + 1] - green) <= 2 &&
            Math.abs(data[index + 2] - blue) <= 2
          ) {
            count += 1;
            break;
          }
        }
      }
      return count;
    };

    // Canvas 2D renderer: read the bitmap directly. Kept first so this step
    // still passes if the canvas is rendered with the Canvas 2D fallback.
    const context2d = canvas.getContext("2d");
    if (context2d) {
      const data = context2d.getImageData(0, 0, canvas.width, canvas.height).data;
      return countHits(data);
    }

    // PixiJS binds WebGL to #game, so getContext("2d") returns null. Read the
    // WebGL framebuffer instead when 2D is unavailable.
    const gl = canvas.getContext("webgl") || canvas.getContext("webgl2");
    if (!gl) return 0;
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return countHits(pixels);
  });
  expect(hits).toBeGreaterThan(20);
});

Then("the Saltglass shard is removed from the scene", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.sprites).not.toContain("reagent.saltglass");
});

Then("my pack contains {string}", async ({ page }, item: string) => {
  const state = await snapshot(page);
  expect(state.pack.some((p) => p.name === item || p.id === item)).toBe(true);
});

Then("my pack does not contain {string}", async ({ page }, item: string) => {
  const state = await snapshot(page);
  expect(state.pack.some((p) => p.name === item || p.id === item)).toBe(false);
});

Then("the HUD message says {string}", async ({ page }, message: string) => {
  await expect(page.locator("#hud-message")).toHaveText(message);
});

Then("the canvas fills the window without scrollbars", async ({ page }) => {
  const metrics = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("#game");
    if (!canvas) throw new Error("canvas missing");
    const rect = canvas.getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      width: rect.width,
      height: rect.height,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
    };
  });
  expect(metrics.width).toBe(metrics.innerWidth);
  expect(metrics.height).toBe(metrics.innerHeight);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);
});
