import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";

const { Then } = createBdd(test);

Then("the HUD shows the area {string}", async ({ page }, area: string) => {
  await expect(page.locator("#area-name")).toContainText(area);
});

Then(
  "the party strip shows {string} with {int} of {int} health",
  async ({ page }, name: string, hp: number, maxHp: number) => {
    const slot = page.locator(".party-slot.is-active");
    await expect(slot).toContainText(name);
    await expect(slot).toContainText(`${hp} / ${maxHp}`);
  },
);

Then("the command rail offers Interact, Attack, Ranged, First Aid, Map and Pack", async ({ page }) => {
  const labels = await page.locator(".command-rail .command-label").allTextContents();
  expect(labels).toEqual(["Interact", "Attack", "Ranged", "First Aid", "Map", "Pack"]);
});

Then("the compass reads {string}", async ({ page }, facing: string) => {
  await expect(page.locator("#compass-reading")).toHaveText(facing);
});

Then("the active party slot has a portrait image", async ({ page }) => {
  const portrait = page.locator(".party-slot.is-active .portrait");
  await expect(portrait).toHaveCSS("background-image", /wayfarer\.png/);
});

Then("the map overlay is open", async ({ page }) => {
  await expect(page.locator("#map-overlay")).toBeVisible();
});

Then("the map shows my discovered tile", async ({ page }) => {
  await expect(page.locator("#map-overlay .map-cell.is-discovered").first()).toBeVisible();
  await expect(page.locator("#map-overlay .map-cell.is-player")).toHaveCount(1);
});

Then("no overlay is open", async ({ page }) => {
  // The title screen is a persistent main-menu overlay; the gameplay overlays
  // (map / pack) should all be closed.
  await expect(page.locator(".overlay:not([hidden]):not(#title-screen)")).toHaveCount(0);
});

Then("the pack overlay is open and says the pack is empty", async ({ page }) => {
  await expect(page.locator("#pack-overlay")).toBeVisible();
  await expect(page.locator("#pack-overlay")).toContainText("Pack is empty");
});

Then("the pack overlay lists {string}", async ({ page }, item: string) => {
  await expect(page.locator("#pack-overlay")).toContainText(item);
});
