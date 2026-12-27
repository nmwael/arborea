import { describe, expect, it } from "vitest";
import { COMPANIONS } from "../../src/content/companions";
import { PORTRAIT_URLS } from "../../src/content/slice";

// CNT-07 contract: every character that has a portrait in PORTRAIT_URLS must
// be definable in COMPANIONS, so companions from every island (not just the
// starting island) can be recruited into the party.
//
// "wayfarer" is the player avatar (always party slot 0, see PARTY in slice.ts),
// not a recruitable companion, so it is excluded from the roster contract.
const PLAYER_CHARACTER_ID = "wayfarer";

// The nine wild islands beyond the starting island (Saltwatch). CNT-07 gives
// each of them companion definitions; Saltwatch already has four.
const WILD_ISLAND_IDS = [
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

const ALL_ISLAND_IDS = ["saltwatch", ...WILD_ISLAND_IDS] as const;

// Every characterId with a portrait URL is a companion that must be definable.
const PORTRAIT_CHARACTER_IDS = Object.keys(PORTRAIT_URLS).filter(
  (characterId) => characterId !== PLAYER_CHARACTER_ID,
);

describe("CNT-07: companion roster covers every island", () => {
  it("defines a COMPANIONS entry for every characterId that has a portrait URL", () => {
    const missing = PORTRAIT_CHARACTER_IDS.filter((characterId) => !(characterId in COMPANIONS));
    expect(
      missing,
      `PORTRAIT_URLS ids without a COMPANIONS entry (CNT-07 must define them): ${missing.join(", ")}`,
    ).toEqual([]);
  });

  it("gives every wild island at least one recruitable companion", () => {
    for (const islandId of WILD_ISLAND_IDS) {
      const prefix = `${islandId}.`;
      const count = Object.keys(COMPANIONS).filter((characterId) =>
        characterId.startsWith(prefix),
      ).length;
      expect(count, `island "${islandId}" has no companions in COMPANIONS`).toBeGreaterThan(0);
    }
  });

  it("every companion def is well-formed: name, hp/maxHp, portraitSpriteId, island-prefixed id", () => {
    for (const characterId of PORTRAIT_CHARACTER_IDS) {
      const def = COMPANIONS[characterId];
      expect(def, `no COMPANIONS entry for ${characterId}`).toBeDefined();
      if (def === undefined) continue;
      expect(def.characterId, characterId).toBe(characterId);
      expect(def.name.length, `${characterId}: name must be non-empty`).toBeGreaterThan(0);
      expect(def.maxHp, `${characterId}: maxHp must be positive`).toBeGreaterThan(0);
      expect(def.hp, `${characterId}: hp must be positive`).toBeGreaterThan(0);
      expect(def.hp, `${characterId}: hp must not exceed maxHp`).toBeLessThanOrEqual(def.maxHp);
      expect(typeof def.portraitSpriteId, `${characterId}: portraitSpriteId must be a string`).toBe(
        "string",
      );
      expect(
        def.portraitSpriteId.length,
        `${characterId}: portraitSpriteId must be non-empty`,
      ).toBeGreaterThan(0);
      const islandPrefix = ALL_ISLAND_IDS.find((islandId) =>
        characterId.startsWith(`${islandId}.`),
      );
      expect(
        islandPrefix,
        `${characterId}: characterId must use a "<island>.<name>" id`,
      ).toBeDefined();
    }
  });
});