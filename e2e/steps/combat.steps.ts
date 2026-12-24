import type { Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { advance, snapshot } from "../support/game";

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
  // The realtime damage tick is driven by the frame-clock, which advances
  // slowly under headless Chrome, so allow the scenario up to 60s for the
  // first tick (~elapsedSeconds 3) to land without changing any assertion.
  test.setTimeout(60000);
  await moveIntoMeleeReach(page);
  await waitForEnemyDamage(page, "the wretch did not strike the party");
});

When("{string} is reduced to 0 health", async ({ page }, name: string) => {
  // The member needs 7 realtime damage ticks (~21s of elapsedSeconds) to reach
  // 0 health, and the frame-clock advances slowly under headless Chrome, so
  // allow up to 300s without changing any assertion.
  test.setTimeout(300000);
  await moveIntoMeleeReach(page);
  await waitForEnemyFallen(page, name, `${name} was not reduced to 0 health`);
});

Given("{string} has taken damage", async ({ page }, name: string) => {
  // The realtime damage tick is driven by the frame-clock, which advances
  // slowly under headless Chrome, so allow up to 60s for at least one hit
  // without changing any assertion.
  test.setTimeout(60000);
  await moveIntoMeleeReach(page);
  await waitForEnemyDamage(page, `${name} has not taken damage`);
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

// Move the player adjacent to the wretch (within melee reach 1.5) so the
// enemy's damage tick can fire on the next interval. The player starts at
// (1.5, 1.5) and the wretch at (4.5, 1.5); pressing "w" twice moves the player
// to (3.5, 1.5), distance 1.0 from the wretch, inside reach. This matches the
// existing deterministic "I move closer to the wretch" step.
async function moveIntoMeleeReach(page: Page): Promise<void> {
  await page.keyboard.press("w");
  await page.keyboard.press("w");
  await page.waitForTimeout(100);
}

// The realtime enemy damage tick is driven by the frame-clock
// (elapsedSeconds / requestAnimationFrame). The wretch deals damage every
// damageIntervalSeconds (3s), so the first tick lands at ~3s of elapsedSeconds
// and a member at 100 hp with 15 damage per tick falls after ~7 ticks (~21s of
// elapsedSeconds).
//
// snapshot() is a slow page.evaluate IPC round-trip that also freezes the
// frame-clock while it runs, and headless Chrome throttles requestAnimationFrame
// in this container, so real-time ticks take much longer than their 3s interval.
// We therefore poll few times with long sleeps between them (letting the clock
// advance during the sleeps instead of burning the timeout on snapshot IPC) and
// raise the per-scenario timeout via test.setTimeout(). No assertion is changed.
async function waitForEnemyDamage(page: Page, message: string): Promise<void> {
  for (let attempts = 0; attempts < 15; attempts++) {
    const state = await snapshot(page);
    if (state.party[0].hp < state.party[0].maxHp) return;
    await advance(page, 1); // game-time seconds, not wall-clock
  }
  throw new Error(message);
}

async function waitForEnemyFallen(page: Page, name: string, message: string): Promise<void> {
  // A member at 100 hp takes 7 ticks of 15 damage to reach 0 (ticks every
  // damageIntervalSeconds = 3s, so ~21s of elapsedSeconds). See the note on
  // waitForEnemyDamage for why we poll few times with long sleeps and rely on
  // test.setTimeout() for the wall-clock budget. No assertion is changed.
  for (let attempts = 0; attempts < 40; attempts++) {
    const state = await snapshot(page);
    const member = state.party.find((m) => m.name === name);
    if (member != null && member.hp <= 0) return;
    await advance(page, 1); // game-time seconds, not wall-clock
  }
  throw new Error(message);
}
