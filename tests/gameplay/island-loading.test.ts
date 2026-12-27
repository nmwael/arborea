import { describe, expect, it } from "vitest";
import { getIslandConfig } from "../../src/content/slice";
import saltwatchJson from "../../src/content/islands/saltwatch.json";
import thornhollowJson from "../../src/content/islands/thornhollow.json";
import emberfallJson from "../../src/content/islands/emberfall.json";
import stillmereJson from "../../src/content/islands/stillmere.json";
import bonegateJson from "../../src/content/islands/bonegate.json";
import glassharborJson from "../../src/content/islands/glassharbor.json";
import mournhavenJson from "../../src/content/islands/mournhaven.json";
import highmarchJson from "../../src/content/islands/highmarch.json";
import lumenfallJson from "../../src/content/islands/lumenfall.json";
import briarwickJson from "../../src/content/islands/briarwick.json";

// GPL-11 contract: each island loads from its own JSON on transition, and the
// JSON carries the per-island data the game needs — map, enemies, loot
// containers, and a `state` block for per-island progression/state.

const ISLAND_IDS = [
  "saltwatch",
  "thornhollow",
  "emberfall",
  "stillmere",
  "bonegate",
  "glassharbor",
  "mournhaven",
  "highmarch",
  "lumenfall",
  "briarwick",
] as const;

// Loose view of an island JSON: the fields GPL-11 asserts on. `state` is the
// per-island progression/state block GPL-11 adds to every island JSON.
interface IslandJsonView {
  areaName: string;
  map: readonly string[];
  pickup: { id: string; name: string; quantity: number } | undefined;
  enemies: readonly unknown[] | undefined;
  containers: readonly unknown[] | undefined;
  state: unknown;
}

const ISLAND_JSONS: Readonly<Record<string, IslandJsonView>> = {
  saltwatch: saltwatchJson as unknown as IslandJsonView,
  thornhollow: thornhollowJson as unknown as IslandJsonView,
  emberfall: emberfallJson as unknown as IslandJsonView,
  stillmere: stillmereJson as unknown as IslandJsonView,
  bonegate: bonegateJson as unknown as IslandJsonView,
  glassharbor: glassharborJson as unknown as IslandJsonView,
  mournhaven: mournhavenJson as unknown as IslandJsonView,
  highmarch: highmarchJson as unknown as IslandJsonView,
  lumenfall: lumenfallJson as unknown as IslandJsonView,
  briarwick: briarwickJson as unknown as IslandJsonView,
};

const islandEntries = ISLAND_IDS.map((islandId) => [islandId, ISLAND_JSONS[islandId]] as const);

describe("GPL-11: per-island loading", () => {
  it("getIslandConfig returns a valid config for every island id", () => {
    for (const islandId of ISLAND_IDS) {
      const config = getIslandConfig(islandId);
      expect(config.areaName.length, `${islandId}: areaName must be non-empty`).toBeGreaterThan(0);
      expect(Array.isArray(config.map), `${islandId}: map must be an array`).toBe(true);
      expect(config.map.length, `${islandId}: map must be non-empty`).toBeGreaterThan(0);
      expect(Array.isArray(config.enemies), `${islandId}: enemies must be an array`).toBe(true);
      expect(config.assets, `${islandId}: assets block must be present`).toBeDefined();
      expect(
        config.assets.spritePrefix.length,
        `${islandId}: assets.spritePrefix must be non-empty`,
      ).toBeGreaterThan(0);
    }
  });

  it("getIslandConfig serves each island's own JSON data", () => {
    for (const [islandId, json] of islandEntries) {
      const config = getIslandConfig(islandId);
      expect(config.areaName, `${islandId}: areaName must come from its own JSON`).toBe(
        json.areaName,
      );
      expect(config.map, `${islandId}: map must come from its own JSON`).toEqual(json.map);
      expect(config.enemies, `${islandId}: enemies must come from its own JSON`).toEqual(
        json.enemies,
      );
    }
  });

  it("unknown island ids fall back to Saltwatch", () => {
    expect(getIslandConfig("no-such-island").areaName).toBe("Saltwatch");
    expect(getIslandConfig(null).areaName).toBe("Saltwatch");
  });

  it("each island JSON declares its pickup, enemies and loot containers", () => {
    for (const [islandId, json] of islandEntries) {
      expect(json.pickup, `${islandId}: pickup`).toBeDefined();
      expect(typeof json.pickup?.id, `${islandId}: pickup.id`).toBe("string");
      expect(typeof json.pickup?.name, `${islandId}: pickup.name`).toBe("string");
      expect(typeof json.pickup?.quantity, `${islandId}: pickup.quantity`).toBe("number");

      expect(Array.isArray(json.enemies), `${islandId}: enemies array`).toBe(true);
      expect((json.enemies ?? []).length, `${islandId}: enemies must not be empty`).toBeGreaterThan(
        0,
      );

      expect(Array.isArray(json.containers), `${islandId}: containers array`).toBe(true);
      expect(
        (json.containers ?? []).length,
        `${islandId}: containers must not be empty`,
      ).toBeGreaterThan(0);
      for (const container of json.containers ?? []) {
        const c = container as {
          id?: unknown;
          x?: unknown;
          y?: unknown;
          loot?: { id?: unknown; quantity?: unknown };
        };
        expect(typeof c.id, `${islandId}: container id`).toBe("string");
        expect(typeof c.x, `${islandId}: container x`).toBe("number");
        expect(typeof c.y, `${islandId}: container y`).toBe("number");
        expect(typeof c.loot?.id, `${islandId}: container ${String(c.id)} loot id`).toBe("string");
        expect(
          typeof c.loot?.quantity,
          `${islandId}: container ${String(c.id)} loot quantity`,
        ).toBe("number");
      }
    }
  });

  it("each island JSON carries a state block for per-island progression and flags", () => {
    // GPL-11: every island JSON declares its own `state` block:
    //   state.islandId — the island this block belongs to
    //   state.flags    — mutable per-island state flags (object of booleans)
    //   state.unlocks  — progression unlock ids earned on this island
    for (const [islandId, json] of islandEntries) {
      const state = json.state as
        | { islandId?: unknown; flags?: unknown; unlocks?: unknown }
        | undefined;
      expect(
        state,
        `${islandId}: island JSON is missing the top-level "state" block required by GPL-11`,
      ).toBeDefined();
      if (state === undefined) continue;
      expect(state.islandId, `${islandId}: state.islandId must match the island id`).toBe(islandId);
      expect(
        typeof state.flags === "object" && state.flags !== null && !Array.isArray(state.flags),
        `${islandId}: state.flags must be an object of flags`,
      ).toBe(true);
      expect(Array.isArray(state.unlocks), `${islandId}: state.unlocks must be an array`).toBe(
        true,
      );
      expect(
        ((state.unlocks as unknown[]) ?? []).every((unlock) => typeof unlock === "string"),
        `${islandId}: state.unlocks entries must be strings`,
      ).toBe(true);
    }
  });
});