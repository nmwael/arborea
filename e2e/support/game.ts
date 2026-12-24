import type { Page } from "@playwright/test";
import type { PackItem, PartyMember, OverlayKind } from "../src/content/slice";

// Playwright expects capitalized arrow key names ("ArrowLeft"), while our
// handler lowercases event.key. Map the player-friendly lowercase names.
export function toPlaywrightKey(key: string): string {
  const map: Record<string, string> = {
    arrowleft: "ArrowLeft",
    arrowright: "ArrowRight",
    arrowup: "ArrowUp",
    arrowdown: "ArrowDown",
  };
  return map[key] ?? key;
}

// Keys that trigger a grid step or turn in the game.
const MOVEMENT_KEYS = new Set(["w", "s", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

export function isMovementKey(key: string): boolean {
  return MOVEMENT_KEYS.has(key.toLowerCase());
}

// Re-establish the page execution context after a navigation or reload. The
// page may reload between steps (e.g. a dev-server refresh), which destroys
// the previous execution context and makes `page.evaluate` throw
// "Execution context was destroyed".
async function reEstablishContext(page: Page): Promise<void> {
  await page.waitForSelector("#game", { state: "attached" });
  await page.waitForFunction(
    () => Boolean((window as { __arborea?: unknown }).__arborea),
  );
}

// Runs a page.evaluate, and if the execution context was destroyed by a
// navigation, re-establishes context and retries once. The common case (no
// navigation) has zero added overhead.
async function evaluateWithRecovery<T>(page: Page, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/execution context was destroyed|navigation/i.test(message)) {
      await reEstablishContext(page);
      return await fn();
    }
    throw error;
  }
}

// Forward the key to the game's keydown listener, which is attached to the
// window (view = doc.defaultView). Dispatching a real KeyboardEvent on the
// #game canvas lets it bubble up to the window listener. A title-screen overlay
// can steal DOM focus from the canvas, so we avoid page.keyboard.press (which
// targets the focused element) and dispatch directly on the canvas instead.
export async function pressGameKey(page: Page, key: string): Promise<void> {
  await evaluateWithRecovery(page, () =>
    page.evaluate((k) => {
      const canvas = document.querySelector<HTMLElement>("#game");
      if (!canvas) throw new Error("#game canvas not found");
      canvas.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    }, key),
  );
}

// Press a movement key and confirm the player actually stepped/turned. The
// first press is given a chance to land without re-pressing (exactly one tile).
// If the runner drops it, retry the press a bounded number of times and surface
// a clear error if input never lands. Set `repress: false` for a "hold", which
// must move exactly one tile and never re-press.
export async function awaitMovement(
  page: Page,
  press: () => Promise<void>,
  before: GameSnapshot,
  options: { repress?: boolean } = {},
): Promise<void> {
  const repress = options.repress ?? true;
  // Wait for the player's position/facing to change using an in-browser
  // predicate. Polling inside the page is far cheaper than a cross-process
  // `page.evaluate` round-trip per poll, which would blow the BDD timeout
  // under throttled headless Chrome.
  const waitForChange = async (timeout: number): Promise<boolean> => {
    try {
      await page.waitForFunction(
        (bx, by, bd) => {
          const s = (window as { __arborea?: { snapshot(): GameSnapshot } }).__arborea
            ?.snapshot();
          return !!s && (s.x !== bx || s.y !== by || s.dir !== bd);
        },
        before.x,
        before.y,
        before.dir,
        { timeout },
      );
      return true;
    } catch {
      return false;
    }
  };

  // Give the first press a chance to land without re-pressing (exactly one tile).
  if (await waitForChange(2000)) {
    return;
  }

  if (!repress) {
    throw new Error(
      `movement key did not take effect; position stayed at x=${before.x}, y=${before.y}, dir=${before.dir}`,
    );
  }

  // If the runner dropped the input, retry the press a bounded number of times
  // and surface a clear error if input never lands.
  for (let attempt = 0; attempt < 8; attempt++) {
    await press();
    if (await waitForChange(1500)) {
      return;
    }
  }
  throw new Error(
    `movement key did not take effect; position stayed at x=${before.x}, y=${before.y}, dir=${before.dir}`,
  );
}

// Press a movement key and wait for the single tile/turn to register. Useful
// for setup steps that must deterministically move the player.
export async function pressAndStep(page: Page, key: string): Promise<void> {
  const pwKey = toPlaywrightKey(key);
  const before = await snapshot(page);
  await pressGameKey(page, pwKey);
  await awaitMovement(page, () => pressGameKey(page, pwKey), before);
}

export interface GameSnapshot {
  atlasReady: boolean;
  x: number;
  y: number;
  dir: number;
  standingOnFloor: boolean;
  sprites: string[];
  visibleSprites: string[];
  pack: PackItem[];
  party: PartyMember[];
  enemies: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    alive: boolean;
    x: number;
    y: number;
    meleeReach: number;
    playerMeleeReach: number;
    playerRangedReach: number;
    nextDamageAt: number;
    nextMoveAt: number;
  }[];
  overlay: OverlayKind | null;
  discovered: number;
  message: string;
  hp: number;
  maxHp: number;
  enemyDamageCount: number;
  elapsedSeconds: number;
  audio: {
    supported: boolean;
    unlocked: boolean;
    muted: boolean;
    ambience: boolean;
    score: string | null;
  };
}

export async function snapshot(page: Page): Promise<GameSnapshot> {
  return evaluateWithRecovery(page, () =>
    page.evaluate(() => {
      const api = (
        window as unknown as {
          __arborea?: { snapshot(): GameSnapshot };
        }
      ).__arborea;
      if (!api) throw new Error("window.__arborea debug API is not available");
      return api.snapshot();
    }),
  );
}

/**
 * Fast-forward the game's frame-clock by `seconds` (logic only, one render).
 * Headless Chrome throttles requestAnimationFrame, so waiting in real time for
 * the 3 s damage tick is slow and flaky; this is deterministic and instant.
 */
export async function advance(page: Page, seconds: number): Promise<void> {
  await page.evaluate((total) => {
    const api = (window as unknown as { __arborea?: { advance(seconds: number): void } }).__arborea;
    if (!api) throw new Error("window.__arborea debug API is not available");
    api.advance(total);
  }, seconds);
}
