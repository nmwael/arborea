import { describe, expect, it } from "vitest";
import { isBlockedCell, isWallCell, wallScale } from "../../src/gameplay/cells";
import { isWallAt } from "../../src/gameplay/movement";
import { getSliceMap } from "../../src/content/slice";

describe("cell kinds", () => {
  it("walls block sight and movement", () => {
    for (const c of ["1", "c", "f", "h"]) {
      expect(isWallCell(c)).toBe(true);
      expect(isBlockedCell(c)).toBe(true);
    }
    expect(isWallCell(undefined)).toBe(true);
  });

  it("deep sea blocks movement but not sight", () => {
    expect(isWallCell("o")).toBe(false);
    expect(isBlockedCell("o")).toBe(true);
  });

  it("shallow water, sand, grass, dirt and stone are walkable", () => {
    for (const c of ["w", "W", "a", "b", "g", "d", "s"]) expect(isBlockedCell(c)).toBe(false);
  });

  it("movement treats deep sea as solid", () => {
    expect(isWallAt(["gow"], 1, 0)).toBe(true);
    expect(isWallAt(["gow"], 2, 0)).toBe(false);
  });
});

describe("wall scale", () => {
  it("is full height except for the sea horizon", () => {
    expect(wallScale("c")).toBe(1);
    expect(wallScale(undefined)).toBe(1);
    expect(wallScale("h")).toBeLessThan(0.1);
  });
});

describe("Saltwatch coast", () => {
  const map = getSliceMap(null);
  const cells = map.join("");

  it("has a beach and a sea", () => {
    for (const c of ["a", "w", "o"]) expect(cells.includes(c)).toBe(true);
  });

  it("only uses known cell characters", () => {
    expect([...new Set(cells)].filter((c) => !"1cfhgdsabwWo".includes(c))).toEqual([]);
  });

  it("is closed at the edge", () => {
    expect(map[0]!.split("").every((c) => isWallCell(c))).toBe(true);
    expect(map.every((r) => isWallCell(r[r.length - 1]))).toBe(true);
    // the start corridor (rows 1-2) runs to the west edge: a dead end, one step behind the player
    expect(map.every((r, y) => y === 1 || y === 2 || isWallCell(r[0]))).toBe(true);
    expect(isWallAt(map, -1, 1)).toBe(true);
  });
});
