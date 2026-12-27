import type { IslandJson } from "./slice";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Required fields of an enemy definition (matches IslandJsonEnemy / EnemyDef). */
const ENEMY_FIELDS = [
  "id",
  "name",
  "hp",
  "maxHp",
  "spriteId",
  "meleeReach",
  "playerMeleeReach",
  "playerRangedReach",
  "damage",
  "damageIntervalSeconds",
  "moveIntervalSeconds",
] as const;

/** Required fields of a placed sprite (matches IslandJsonSprite). */
const SPRITE_FIELDS = ["id", "x", "y"] as const;

/**
 * Asserts that a parsed island JSON file conforms to the island data shape,
 * so every island runs on the same code and only the island JSON differs.
 * Throws on the first problem found.
 */
export function validateIslandJson(raw: unknown): asserts raw is IslandJson {
  if (!isRecord(raw)) {
    throw new Error("Island JSON must be an object");
  }

  if (!isFiniteNumber(raw.width) || !isFiniteNumber(raw.height)) {
    throw new Error("Island JSON must have numeric width and height");
  }

  if (!Array.isArray(raw.map) || !raw.map.every(isString)) {
    throw new Error("Island JSON must have a map: string[]");
  }
  // width/height are nominal metadata; the engine treats missing/off-map
  // cells as wall, so rows are only required to be strings.

  if (typeof raw.areaName !== "string" || raw.areaName.length === 0) {
    throw new Error("Island JSON must have a non-empty areaName");
  }
  if (typeof raw.timeLabel !== "string") {
    throw new Error("Island JSON must have a timeLabel");
  }

  if (!isRecord(raw.pickup)) {
    throw new Error("Island JSON must have a pickup object");
  }
  if (typeof raw.pickup.id !== "string" || typeof raw.pickup.name !== "string" || !isFiniteNumber(raw.pickup.quantity)) {
    throw new Error("Island JSON pickup must have string id/name and numeric quantity");
  }

  if (!Array.isArray(raw.enemies)) {
    throw new Error("Island JSON must have an enemies array");
  }
  for (const enemy of raw.enemies) {
    if (!isRecord(enemy)) {
      throw new Error("Island JSON enemies must be objects");
    }
    for (const field of ENEMY_FIELDS) {
      if (!(field in enemy)) {
        throw new Error(`Island JSON enemy is missing field ${String(field)}`);
      }
      if (!isFiniteNumber(enemy[field]) && field !== "id" && field !== "name" && field !== "spriteId") {
        throw new Error(`Island JSON enemy field ${String(field)} must be a number`);
      }
    }
    if (typeof enemy.id !== "string" || typeof enemy.name !== "string" || typeof enemy.spriteId !== "string") {
      throw new Error("Island JSON enemy id/name/spriteId must be strings");
    }
  }

  if (!Array.isArray(raw.sprites)) {
    throw new Error("Island JSON must have a sprites array");
  }
  for (const sprite of raw.sprites) {
    if (!isRecord(sprite)) {
      throw new Error("Island JSON sprites must be objects");
    }
    for (const field of SPRITE_FIELDS) {
      if (!(field in sprite)) {
        throw new Error(`Island JSON sprite is missing field ${String(field)}`);
      }
    }
    if (typeof sprite.id !== "string" || !isFiniteNumber(sprite.x) || !isFiniteNumber(sprite.y)) {
      throw new Error("Island JSON sprite id must be a string and x/y numbers");
    }
  }

  if (raw.monsters !== undefined) {
    if (!Array.isArray(raw.monsters) || !raw.monsters.every(isRecord)) {
      throw new Error("Island JSON monsters must be an array of objects");
    }
  }
  if (raw.containers !== undefined) {
    if (!Array.isArray(raw.containers) || !raw.containers.every(isRecord)) {
      throw new Error("Island JSON containers must be an array of objects");
    }
  }
  if (raw.variants !== undefined) {
    if (!isRecord(raw.variants)) {
      throw new Error("Island JSON variants must be an object");
    }
    for (const variant of Object.values(raw.variants)) {
      if (!isRecord(variant) || !Array.isArray(variant.map) || !variant.map.every(isString)) {
        throw new Error("Each island variant must have a string[] map");
      }
      if (!Array.isArray(variant.sprites) || !variant.sprites.every(isRecord)) {
        throw new Error("Each island variant must have a sprites array");
      }
    }
  }

  if (!isRecord(raw.assets)) {
    throw new Error("Island JSON must have an assets block");
  }
  const assets = raw.assets;
  if (typeof assets.spritePrefix !== "string" || assets.spritePrefix.length === 0) {
    throw new Error("Island JSON assets.spritePrefix must be a non-empty string");
  }
  if (!isRecord(assets.textures)) {
    throw new Error("Island JSON assets.textures must be an object");
  }
  const textures = assets.textures;
  for (const role of ["wall", "floor", "sky"]) {
    if (typeof textures[role] !== "string" || textures[role].length === 0) {
      throw new Error(`Island JSON assets.textures.${role} must be a non-empty string`);
    }
  }
  for (const set of ["wallVariants", "floorVariants", "floorWetVariants"]) {
    if (!Array.isArray(textures[set]) || !textures[set].every(isString)) {
      throw new Error(`Island JSON assets.textures.${set} must be a string[]`);
    }
  }
  for (const tileMap of ["wallTiles", "floorTiles"]) {
    if (!isRecord(textures[tileMap])) {
      throw new Error(`Island JSON assets.textures.${tileMap} must be an object`);
    }
    for (const url of Object.values(textures[tileMap])) {
      if (typeof url !== "string" || url.length === 0) {
        throw new Error(`Island JSON assets.textures.${tileMap} values must be non-empty strings`);
      }
    }
  }

  // Data integrity: every enemy uses this island's sprite prefix, so enemy
  // sprites never leak between islands when the asset set switches.
  const prefix = assets.spritePrefix;
  for (const enemy of raw.enemies) {
    if (!isString(enemy.spriteId) || !enemy.spriteId.startsWith(prefix)) {
      throw new Error(
        `Island JSON enemy ${String(enemy.id)} spriteId ${String(enemy.spriteId)} does not start with assets.spritePrefix "${prefix}"`,
      );
    }
  }

  // GPL-11: every island JSON carries a state block for per-island
  // progression and flags; lock it to the IslandJsonState shape.
  if (raw.state === undefined) {
    throw new Error("Island JSON must have a state block");
  }
  if (!isRecord(raw.state)) {
    throw new Error("Island JSON state must be an object");
  }
  const state = raw.state;
  if (typeof state.islandId !== "string" || state.islandId.length === 0) {
    throw new Error("Island JSON state.islandId must be a non-empty string");
  }
  if (!isRecord(state.flags)) {
    throw new Error("Island JSON state.flags must be an object");
  }
  for (const [flagName, value] of Object.entries(state.flags)) {
    if (typeof value !== "boolean") {
      throw new Error(`Island JSON state.flags.${flagName} must be a boolean`);
    }
  }
  if (!Array.isArray(state.unlocks) || !state.unlocks.every(isString)) {
    throw new Error("Island JSON state.unlocks must be a string[]");
  }
}
