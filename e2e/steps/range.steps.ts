import type { Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { advance, snapshot, type GameSnapshot } from "../support/game";

const { Given, When, Then } = createBdd(test);

// Reuse "the wretch is in front of me" from combat.steps.ts.

let lastWretchDistance: number | null = null;

Given("the wretch is far from me", async ({ page }) => {
  // Distance from player (1.5, 1.5) to wretch (4.5, 1.5) is 3.0 tiles,
  // beyond melee reach (1.5) but within ranged reach (6).
  const state = await snapshot(page);
  const wretch = state.enemies.find((e) => e.id === "saltwatch.wretch");
  expect(wretch).toBeDefined();
  expect(wretch!.alive).toBe(true);
  lastWretchDistance = wretchDistance(state);
});

When("I wait for the wretch to move", async ({ page }) => {
  // Capture initial distance, then wait for the enemy movement tick to close it.
  const initialState = await snapshot(page);
  lastWretchDistance = wretchDistance(initialState);
  await expect
    .poll(async () => {
      const state = await snapshot(page);
      const dist = wretchDistance(state);
      return lastWretchDistance !== null && dist < lastWretchDistance;
    },
    { timeout: 20000, message: "the wretch did not move closer" },
  )
    .toBe(true);
});

Then("the wretch is closer to me than before", async ({ page }) => {
  const state = await snapshot(page);
  const dist = wretchDistance(state);
  expect(lastWretchDistance).not.toBeNull();
  expect(dist).toBeLessThan(lastWretchDistance!);
});

When("I wait for the wretch to reach melee range and strike", async ({ page }) => {
  // The realtime damage tick is driven by the frame-clock, which advances
  // slowly under headless Chrome, so allow up to 60s for the strike to land
  // without changing any assertion.
  test.setTimeout(60000);
  await moveIntoMeleeReach(page);
  await waitForEnemyDamage(page, "the wretch did not reach melee range and strike");
});

When("I press R", async ({ page }) => {
  await page.keyboard.press("r");
});

Then("nothing is in reach to attack", async ({ page }) => {
  const state = await snapshot(page);
  const before = state.enemies.find((e) => e.id === "saltwatch.wretch")!.hp;
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const after = (await snapshot(page)).enemies.find((e) => e.id === "saltwatch.wretch")!.hp;
  expect(after).toBe(before);
});

Then("the wretch takes ranged damage", async ({ page }) => {
  const state = await snapshot(page);
  const before = state.enemies.find((e) => e.id === "saltwatch.wretch")!.hp;
  await page.keyboard.press("r");
  await page.waitForTimeout(300);
  const after = (await snapshot(page)).enemies.find((e) => e.id === "saltwatch.wretch")!.hp;
  expect(after).toBeLessThan(before);
});

// Helper: distance between player and wretch.
function wretchDistance(state: GameSnapshot): number {
  const player = { x: state.x, y: state.y };
  const wretch = state.enemies.find((e) => e.id === "saltwatch.wretch");
  if (!wretch) return Number.POSITIVE_INFINITY;
  return Math.hypot(wretch.x - player.x, wretch.y - player.y);
}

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
// damageIntervalSeconds (3s), so the first tick lands at ~3s of elapsedSeconds.
//
// snapshot() is a slow page.evaluate IPC round-trip that also freezes the
// frame-clock while it runs, and headless Chrome throttles requestAnimationFrame
// in this container, so real-time ticks take much longer than their 3s interval.
// We therefore poll few times with long sleeps between them and raise the
// per-scenario timeout via test.setTimeout(). No assertion is changed.
async function waitForEnemyDamage(page: Page, message: string): Promise<void> {
  for (let attempts = 0; attempts < 15; attempts++) {
    const state = await snapshot(page);
    if (state.party[0].hp < state.party[0].maxHp) return;
    await advance(page, 1); // game-time seconds, not wall-clock
  }
  throw new Error(message);
}
