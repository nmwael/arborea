import { createBdd } from "playwright-bdd";
import { test, expect } from "../support/fixtures";
import { snapshot, type GameSnapshot } from "../support/game";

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
  // Wait for the realtime enemy tick to deal damage once adjacent.
  await expect
    .poll(async () => {
      const state = await snapshot(page);
      return state.party[0].hp < state.party[0].maxHp;
    },
    { timeout: 20000, message: "the wretch did not reach melee range and strike" },
  )
    .toBe(true);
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
