import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { snapshot } from "../support/game";

const { When, Then } = createBdd(test);

// Reuse the existing "I hold {string} for {int} milliseconds" step from
// game.steps.ts; no need to redefine it here.

Then("my position is blocked before the wretch", async ({ page }) => {
  // The wretch stands at x=4.5. With entity collision the player stops short
  // of it; without collision the player would slide past toward the far wall.
  const state = await snapshot(page);
  expect(state.x).toBeLessThan(4.4);
});
