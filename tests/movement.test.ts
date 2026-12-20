import { describe, expect, it } from "vitest";
import { isWallAt, movePlayer, stepPlayer } from "../src/gameplay/movement";

const map = [
  "111111",
  "100001",
  "101001",
  "100001",
  "111111",
];

describe("player movement", () => {
  it("treats walls and out-of-bounds cells as blocked", () => {
    expect(isWallAt(map, 1, 1)).toBe(false);
    expect(isWallAt(map, 0, 1)).toBe(true);
    expect(isWallAt(map, 2, 2)).toBe(true);
    expect(isWallAt(map, -1, 1)).toBe(true);
    expect(isWallAt(map, 1, 99)).toBe(true);
  });

  it("slides along a wall instead of passing through it", () => {
    const result = movePlayer(map, { x: 1.5, y: 1.5 }, -1, 1);
    expect(result.x).toBe(1.5);
    expect(result.y).toBe(2.5);
    expect(isWallAt(map, Math.floor(result.x), Math.floor(result.y))).toBe(false);
  });

  it("moves forward along the facing direction and rotates on turn", () => {
    const forward = stepPlayer(
      map,
      { x: 1.5, y: 1.5, dir: 0 },
      { forward: 1, strafe: 0, turn: 0 },
      2,
      0.5,
    );
    expect(forward.x).toBeCloseTo(2.5, 5);
    expect(forward.y).toBeCloseTo(1.5, 5);
    expect(forward.dir).toBeCloseTo(0, 5);

    const turned = stepPlayer(
      map,
      { x: 1.5, y: 1.5, dir: 0 },
      { forward: 0, strafe: 0, turn: 1 },
      2,
      0.5,
    );
    expect(turned.x).toBeCloseTo(1.5, 5);
    expect(turned.dir).toBeCloseTo(1, 5);
  });

  it("strafes perpendicular to the facing direction", () => {
    const strafed = stepPlayer(
      map,
      { x: 1.5, y: 1.5, dir: 0 },
      { forward: 0, strafe: 1, turn: 0 },
      1,
      1,
    );
    expect(strafed.x).toBeCloseTo(1.5, 5);
    expect(strafed.y).toBeCloseTo(2.5, 5);
  });
});
