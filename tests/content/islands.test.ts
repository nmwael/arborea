import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "fs";
import { validateIslandJson } from "../../src/content/islandValidator";
import {
  getIslandConfig,
  getIslandView,
  getSliceMap,
  SLICE_SPRITES,
  type IslandConfig,
} from "../../src/content/slice";
import saltwatchJson from "../../src/content/islands/saltwatch.json";
import thornhollowJson from "../../src/content/islands/thornhollow.json";
import emberfallJson from "../../src/content/islands/emberfall.json";

const ISLAND_IDS = ["saltwatch", "thornhollow", "emberfall"] as const;
const ISLAND_ID_REGEX = /\b(saltwatch|thornhollow|emberfall)\b/;

// Files that describe per-island content (JSON plus the content layer that
// loads it) may mention island ids; generic game code must not.
const EXCLUDED = new Set(["content", "audio/scores.ts"]);

function collectIslandIdMentions(root = "src"): string[] {
  const offending: string[] = [];
  for (const entry of readdirSync(root, { recursive: true })) {
    if (!entry.endsWith(".ts")) continue;
    // content/ is the data layer (island JSONs, loader, companions, validator);
    // audio/scores.ts is the music score registry keyed by island id.
    if (entry.split("/")[0] === "content" || entry === "audio/scores.ts") continue;
    const content = readFileSync(`${root}/${entry}`, "utf8");
    if (ISLAND_ID_REGEX.test(content)) offending.push(entry);
  }
  return offending;
}

describe("island JSON shape", () => {
  it("validates Saltwatch against the island data shape", () => {
    expect(() => validateIslandJson(saltwatchJson)).not.toThrow();
  });

  it("validates Thornhollow against the island data shape", () => {
    expect(() => validateIslandJson(thornhollowJson)).not.toThrow();
  });

  it("validates Emberfall against the island data shape", () => {
    expect(() => validateIslandJson(emberfallJson)).not.toThrow();
  });
});

describe("island assets (Saltwatch values moved over unchanged)", () => {
  it("Saltwatch keeps its existing texture files and sprite prefix", () => {
    const assets = saltwatchJson.assets!;
    expect(assets.spritePrefix).toBe("saltwatch.");
    const { textures } = assets;
    expect(textures.wall).toBe("textures/saltwatch-wall.png");
    expect(textures.floor).toBe("textures/saltwatch-floor.png");
    expect(textures.sky).toBe("textures/saltwatch-sky.png");
    expect(textures.floorTiles.g).toBe("textures/saltwatch-ground-grass.png");
    expect(textures.floorTiles.d).toBe("textures/saltwatch-dirt.png");
    expect(textures.floorTiles.s).toBe("textures/saltwatch-stone.png");
    expect(textures.floorTiles.a).toBe("textures/saltwatch-ground-sand.png");
    expect(textures.floorTiles.b).toBe("textures/saltwatch-shore-sand.png");
    expect(textures.floorTiles.w).toBe("textures/saltwatch-shore-water.png");
    expect(textures.floorTiles.o).toBe("textures/saltwatch-shallow.png");
    expect(textures.floorTiles.h).toBe("textures/saltwatch-deep.png");
    expect(textures.wallTiles.c).toBe("textures/saltwatch-wall-cliff.png");
    expect(textures.wallTiles.f).toBe("textures/saltwatch-wall-forest.png");
    expect(textures.wallTiles.h).toBe("textures/saltwatch-wall-horizon.png");
    expect(textures.wallVariants).toEqual([
      "textures/saltwatch-wall-0.png",
      "textures/saltwatch-wall-1.png",
      "textures/saltwatch-wall-2.png",
      "textures/saltwatch-wall-3.png",
    ]);
    expect(textures.floorVariants).toHaveLength(4);
    expect(textures.floorWetVariants).toHaveLength(4);
    // Every enemy carries the island's sprite prefix.
    for (const enemy of saltwatchJson.enemies) {
      expect(enemy.spriteId.startsWith("saltwatch.")).toBe(true);
    }
  });

  it("Thornhollow and Emberfall declare their own asset blocks", () => {
    for (const [id, json, prefix] of [
      ["thornhollow", thornhollowJson, "thornhollow."],
      ["emberfall", emberfallJson, "emberfall."],
    ] as const) {
      const assets = json.assets!;
      expect(assets.spritePrefix, id).toBe(prefix);
      expect(typeof assets.textures.wall, id).toBe("string");
      expect(typeof assets.textures.floor, id).toBe("string");
      expect(typeof assets.textures.sky, id).toBe("string");
      expect(Array.isArray(assets.textures.wallVariants), id).toBe(true);
      expect(Array.isArray(assets.textures.floorVariants), id).toBe(true);
      expect(Array.isArray(assets.textures.floorWetVariants), id).toBe(true);
      expect(typeof assets.textures.floorTiles.g, id).toBe("string");
      expect(typeof assets.textures.wallTiles.c, id).toBe("string");
      for (const enemy of json.enemies) {
        expect(enemy.spriteId.startsWith(prefix), id).toBe(true);
      }
    }
  });
});

describe("no island ids in generic code", () => {
  it("no TypeScript file under src/ outside src/content/ mentions an island id", () => {
    // src/audio/scores.ts is a music score registry: per-island cues keyed by
    // id (data consulted by name); it contains no island branching code and
    // is owned by the audio persona, so it is excluded here.
    const offending = collectIslandIdMentions();
    expect(offending).toEqual(
      [],
      `unexpected island id mentions in generic code: ${offending.join(", ")}`,
    );
  });
});

describe("switching the active island", () => {
  it("loads each island's own asset set", () => {
    const saltwatch: IslandConfig = getIslandConfig("saltwatch");
    const thornhollow: IslandConfig = getIslandConfig("thornhollow");
    const emberfall: IslandConfig = getIslandConfig("emberfall");

    expect(saltwatch.assets.textures.wall).toBe("textures/saltwatch-wall.png");
    expect(thornhollow.assets.spritePrefix).not.toBe(saltwatch.assets.spritePrefix);
    expect(emberfall.assets.spritePrefix).not.toBe(saltwatch.assets.spritePrefix);
    expect(thornhollow.assets).not.toEqual(saltwatch.assets);
    expect(emberfall.assets).not.toEqual(saltwatch.assets);

    // Thornhollow/Emberfall art does not exist yet: they point at the
    // Saltwatch texture files from their own JSON, no code change needed.
    expect(thornhollow.assets.textures.wall).toBe(saltwatch.assets.textures.wall);
    expect(emberfall.assets.textures.floor).toBe(saltwatch.assets.textures.floor);
  });

  it("unknown island ids fall back to the default starting island", () => {
    expect(getIslandConfig(null).areaName).toBe("Saltwatch");
    expect(getIslandConfig("saltwatch").areaName).toBe("Saltwatch");
    expect(getIslandConfig("no-such-island").areaName).toBe("Saltwatch");
  });

  it("only the starting island honours ?look=g/h/i; other islands use their base map", () => {
    const startingLookG = getIslandView(null, "g");
    expect(startingLookG.map).toBe(getSliceMap("g"));
    expect(startingLookG.sprites).not.toBe(SLICE_SPRITES);

    const startingBase = getIslandView(null, null);
    expect(startingBase.map).toBe(getSliceMap(null));
    expect(startingBase.sprites).toBe(SLICE_SPRITES);

    const thornhollowLookG = getIslandView("thornhollow", "g");
    expect(thornhollowLookG.map).toBe(getIslandConfig("thornhollow").map);
    expect(thornhollowLookG.sprites).toBe(getIslandConfig("thornhollow").sprites);
  });
});
