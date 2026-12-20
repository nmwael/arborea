import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { snapshot } from "../support/game";

const { Then } = createBdd(test);

Then("the game reports sound as locked", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.audio.unlocked).toBe(false);
});

Then("the game reports sound as unlocked", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.audio.unlocked).toBe(true);
});

Then("the game reports ambience as playing", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.audio.ambience).toBe(true);
});

Then("the game reports sound as muted", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.audio.muted).toBe(true);
});

Then("the game reports sound as unmuted", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.audio.muted).toBe(false);
});

Then("the game reports the score as {string}", async ({ page }, score: string) => {
  const state = await snapshot(page);
  expect(state.audio.score).toBe(score);
});

Then("the sound indicator reads {string}", async ({ page }, state: string) => {
  await expect(page.locator("#sound-state")).toHaveText(state);
});
