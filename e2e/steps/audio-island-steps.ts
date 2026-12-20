import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";

const { Then } = createBdd(test);

Then("the scores section contains island cards", async ({ page }) => {
  const islandCards = page.locator(".is-island");
  const count = await islandCards.count();
  expect(count).toBeGreaterThan(0);
  // Verify we have the expected number of islands (10 based on ISLAND_SCENARIOS)
  expect(count).toBe(10);
});

Then("there are island cards for each known island", async ({ page }) => {
  const islandNames = [
    "saltwatch",
    "thornhollow",
    "emberfall",
    "stillmere",
    "bonegate",
    "glassharbor",
    "mournhaven",
    "briarwick",
    "highmarch",
    "lumenfall",
  ];

  for (const name of islandNames) {
    const card = page.locator(` .is-island h3:has-text("${name}")`);
    await expect(card).toBeVisible();
  }
});

Then("each island card has a Play button", async ({ page }) => {
  const playButtons = page.locator(".is-island .btn-play");
  const count = await playButtons.count();
  expect(count).toBe(10);

  for (let i = 0; i < count; i++) {
    await expect(playButtons.nth(i)).toBeVisible();
    await expect(playButtons.nth(i)).toHaveAttribute("aria-label");
  }
});