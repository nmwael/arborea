import type { Page } from "@playwright/test";
import type { PackItem, PartyMember, OverlayKind } from "../src/content/slice";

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
  return page.evaluate(() => {
    const api = (
      window as unknown as {
        __arborea?: { snapshot(): GameSnapshot };
      }
    ).__arborea;
    if (!api) throw new Error("window.__arborea debug API is not available");
    return api.snapshot();
  });
}
