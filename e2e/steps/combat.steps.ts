import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { snapshot } from "../support/game";

const { Given, When, Then } = createBdd(test);

Given("the wretch is in front of me", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.sprites).toContain("saltwatch.wretch");
});

Given("the wretch is alive and in reach", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.sprites).toContain("saltwatch.wretch");
});

Given("I move closer to the wretch", async ({ page }) => {
  // Move two tiles east (1.5 -> 3.5) to be within melee reach (1.5) of the
  // wretch at x=4.5.
  await page.keyboard.press("w");
  await page.keyboard.press("w");
  await page.waitForTimeout(100);
});

When("I keep attacking until the wretch falls", async ({ page }) => {
  // Attack repeatedly until the wretch is removed from the scene.
  await expect
    .poll(async () => {
      await page.keyboard.press("Enter");
      return (await snapshot(page)).sprites;
    },
    { timeout: 20000, message: "the wretch was not defeated" },
  )
    .not.toContain("saltwatch.wretch");
});

When("I wait for the wretch to strike", async ({ page }) => {
  // The realtime damage tick strikes the active party member every few seconds.
  // Poll until the player's HP has dropped (the portrait flash is transient and
  // may already have expired by the time we poll).
  await expect
    .poll(async () => {
      const state = await snapshot(page);
      return state.party[0].hp < state.party[0].maxHp;
    },
    { timeout: 20000, message: "the wretch did not strike the party" },
  )
    .toBe(true);
});

When("{string} is reduced to 0 health", async ({ page }, name: string) => {
  // Wait for the realtime enemy ticks to bring the active member to 0 health.
  await expect
    .poll(async () => {
      const state = await snapshot(page);
      const member = state.party.find((m) => m.name === name);
      return member ? member.hp : 0;
    },
    { timeout: 90000, message: `${name} was not reduced to 0 health` },
  )
    .toBeLessThanOrEqual(0);
});

Given("{string} has taken damage", async ({ page }, name: string) => {
  // Wait for the realtime enemy tick to deal at least one hit to the member.
  await expect
    .poll(async () => {
      const state = await snapshot(page);
      const member = state.party.find((m) => m.name === name);
      return member ? member.hp < member.maxHp : false;
    },
    { timeout: 20000, message: `${name} has not taken damage` },
  )
    .toBe(true);
});

When("I open the pack and use {string}", async ({ page }, item: string) => {
  await page.keyboard.press("i");
  await expect(page.locator("#pack-overlay")).toBeVisible();
  await expect(page.locator("#pack-overlay")).toContainText(item);
  // Click the pack item to use it.
  await page.locator("#pack-overlay .pack-item").first().click();
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
});

Then("the party strip shows five slots", async ({ page }) => {
  await expect(page.locator("#party-strip .party-slot")).toHaveCount(5);
});

Then("slot 1 is active and shows {string} at full health", async ({ page }, name: string) => {
  const slot = page.locator("#party-strip .party-slot").first();
  await expect(slot).toHaveAttribute("aria-pressed", "true");
  await expect(slot).toContainText(name);
  await expect(slot).toContainText("100 / 100");
});

Then("slots 2 through 5 are empty", async ({ page }) => {
  const slots = page.locator("#party-strip .party-slot.is-empty");
  await expect(slots).toHaveCount(4);
});

Then("the wretch takes damage", async ({ page }) => {
  const state = await snapshot(page);
  const enemy = state.enemies.find((e) => e.id === "saltwatch.wretch");
  expect(enemy).toBeDefined();
  expect(enemy!.alive).toBe(true);
  expect(enemy!.hp).toBeLessThan(enemy!.maxHp);
});

Then("the wretch is removed from the scene", async ({ page }) => {
  const state = await snapshot(page);
  expect(state.sprites).not.toContain("saltwatch.wretch");
});

Then("the active portrait flashes red", async ({ page }) => {
  const portrait = page.locator("#party-strip .party-slot.is-active .portrait");
  // The damage mark persists until the next effect change, so it can be observed.
  await expect(portrait).toHaveClass(/damage-flash/);
});

Then("the party strip shows reduced health for {string}", async ({ page }, name: string) => {
  const state = await snapshot(page);
  const member = state.party.find((m) => m.name === name);
  expect(member).toBeDefined();
  expect(member!.hp).toBeLessThan(member!.maxHp);
  const slot = page.locator("#party-strip .party-slot.is-active");
  await expect(slot).toContainText(`${member!.hp} / ${member!.maxHp}`);
});

Then("slot 1 shows {string}", async ({ page }, status: string) => {
  const slot = page.locator("#party-strip .party-slot").first();
  await expect(slot).toContainText(status);
});

Then("the portrait carries the fallen mark", async ({ page }) => {
  const slot = page.locator("#party-strip .party-slot").first();
  await expect(slot).toHaveClass(/is-fallen/);
});

Then("{string} health is restored", async ({ page }, name: string) => {
  const state = await snapshot(page);
  const member = state.party.find((m) => m.name === name);
  expect(member).toBeDefined();
  expect(member!.hp).toBe(member!.maxHp);
});

Then("{string} is removed from my pack", async ({ page }, item: string) => {
  const state = await snapshot(page);
  expect(state.pack).not.toContainEqual(expect.objectContaining({ id: item }));
});
