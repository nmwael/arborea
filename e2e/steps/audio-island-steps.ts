import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";

const { Given, Then } = createBdd(test);

const ISLAND_NAMES = [
  "Saltwatch",
  "Thornhollow",
  "Emberfall",
  "Stillmere",
  "Bonegate",
  "Glassharbor",
  "Mournhaven",
  "Briarwick",
  "Highmarch",
  "Lumenfall",
] as const;

Given("I open the audio workbench", async ({ page }) => {
  await page.goto("/dev/audio.html");
});

Given("the page has loaded", async ({ page }) => {
  await expect(page.locator("#status")).toBeVisible();
});

Then("the scores section contains island cards", async ({ page }) => {
  const islandCards = page.locator(".is-island");
  await expect(islandCards).toHaveCount(ISLAND_NAMES.length);
});

Then("there are island cards for each known island", async ({ page }) => {
  for (const name of ISLAND_NAMES) {
    const card = page.locator(`.is-island .card-title:text-is("${name}")`);
    await expect(card).toBeVisible();
  }
});

Then("each island card has a {string} button", async ({ page }, label: string) => {
  const cards = page.locator(".is-island");
  const count = await cards.count();
  expect(count).toBe(ISLAND_NAMES.length);
  for (let i = 0; i < count; i++) {
    const button = cards.nth(i).locator(".btn-play", { hasText: label });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute("aria-label");
  }
});