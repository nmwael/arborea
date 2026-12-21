import { describe, expect, it } from "vitest";
import {
  ENTITY_COLLISION_RADIUS,
  GRID_TILE,
  TURN_STEP,
  isEntityAt,
  isWallAt,
  movePlayer,
  stepForward,
  stepBackward,
  stepStrafeLeft,
  stepStrafeRight,
  stepPlayer,
  turnLeft,
  turnRight,
} from "../src/gameplay/movement";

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

  it("reports an entity within the collision radius", () => {
    const entities = [{ x: 2.5, y: 1.5 }];
    expect(isEntityAt(entities, 2.5, 1.5)).toBe(true);
    expect(isEntityAt(entities, 2.2, 1.5)).toBe(true);
    expect(isEntityAt(entities, 2.1, 1.5)).toBe(false);
  });

  it("blocks movement into an entity", () => {
    const entities = [{ x: 2.5, y: 1.5 }];
    const blocked = movePlayer(
      map,
      { x: 1.5, y: 1.5 },
      1,
      0,
      entities,
    );
    expect(blocked.x).toBeCloseTo(1.5, 5);
    expect(blocked.y).toBeCloseTo(1.5, 5);
  });

  it("still allows movement not toward an entity", () => {
    const entities = [{ x: 2.5, y: 1.5 }];
    const free = movePlayer(map, { x: 1.5, y: 1.5 }, 0, 1, entities);
    expect(free.x).toBeCloseTo(1.5, 5);
    expect(free.y).toBeCloseTo(2.5, 5);
  });

  describe("grid step movement", () => {
    const openMap = [
      "11111",
      "10001",
      "10001",
      "10001",
      "11111",
    ];

    it("steps forward one tile along the facing direction", () => {
      const result = stepForward(openMap, { x: 1.5, y: 1.5, dir: 0 });
      expect(result.x).toBeCloseTo(2.5, 5);
      expect(result.y).toBeCloseTo(1.5, 5);
      expect(result.dir).toBeCloseTo(0, 5);
    });

    it("steps backward one tile along the facing direction", () => {
      const result = stepBackward(openMap, { x: 2.5, y: 1.5, dir: 0 });
      expect(result.x).toBeCloseTo(1.5, 5);
      expect(result.y).toBeCloseTo(1.5, 5);
    });

    it("steps left when strafing left", () => {
      const result = stepStrafeLeft(openMap, { x: 2.5, y: 2.5, dir: 0 });
      expect(result.x).toBeCloseTo(2.5, 5);
      expect(result.y).toBeCloseTo(1.5, 5);
    });

    it("steps right when strafing right", () => {
      const result = stepStrafeRight(openMap, { x: 2.5, y: 2.5, dir: 0 });
      expect(result.x).toBeCloseTo(2.5, 5);
      expect(result.y).toBeCloseTo(3.5, 5);
    });

    it("turns left one compass point", () => {
      const result = turnLeft({ x: 2.5, y: 2.5, dir: 0 });
      expect(result.dir).toBeCloseTo(-TURN_STEP, 5);
      expect(result.x).toBeCloseTo(2.5, 5);
      expect(result.y).toBeCloseTo(2.5, 5);
    });

    it("turns right one compass point", () => {
      const result = turnRight({ x: 2.5, y: 2.5, dir: 0 });
      expect(result.dir).toBeCloseTo(TURN_STEP, 5);
      expect(result.x).toBeCloseTo(2.5, 5);
      expect(result.y).toBeCloseTo(2.5, 5);
    });

    it("does not move forward into a wall", () => {
      // Wall at x=4, y=1 blocks movement from (3.5, 1.5) facing east.
      const result = stepForward(openMap, { x: 3.5, y: 1.5, dir: 0 });
      expect(result.x).toBeCloseTo(3.5, 5);
      expect(result.y).toBeCloseTo(1.5, 5);
    });

    it("does not move forward into an entity", () => {
      const entities = [{ x: 2.5, y: 1.5 }];
      const result = stepForward(openMap, { x: 1.5, y: 1.5, dir: 0 }, entities);
      expect(result.x).toBeCloseTo(1.5, 5);
      expect(result.y).toBeCloseTo(1.5, 5);
    });

    it("GRID_TILE is one cell and TURN_STEP is one compass point", () => {
      expect(GRID_TILE).toBe(1);
      expect(TURN_STEP).toBeCloseTo(Math.PI / 4, 5);
    });
  });
});
