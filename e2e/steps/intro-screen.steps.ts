import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { snapshot } from "../support/game";

const { Given, When, Then } = createBdd(test);

// -- Title screen visibility --

Given("the title screen is displayed", async ({ page }) => {
  const titleScreen = page.locator("#title-screen");
  await expect(titleScreen).toBeVisible();
});

Given("the world is not interactive yet", async ({ page }) => {
  const titleScreen = page.locator("#title-screen");
  await expect(titleScreen).toBeVisible();
  // The game should not have started processing movement
  const state = await snapshot(page);
  expect(state.audio.unlocked).toBe(false);
});

When("I press Enter", async ({ page }) => {
  // Simulate pressing Enter to start the run
  await page.keyboard.press("Enter");
});

Then("the run starts", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.audio.unlocked).toBe(true);
});

Then("the intro score begins", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.audio.score).toBe("intro");
});

/* step shared with audio.feature — do not duplicate */