export interface PlayerStats {
  hp: number;
  maxHp: number;
}

export type EffectKind = "none" | "damage" | "heal" | "fallen";

export interface PartyMember extends PlayerStats {
  characterId: string;
  name: string;
  portraitSpriteId: string;
  alive: boolean;
  effect: EffectKind;
  // Whether the party member can cast resonance magic. Optional here because
  // companions are recruited from COMPANIONS (src/gameplay/recruitment.ts),
  // which is wired up separately; the content definitions live under
  // src/content/lore/characters/ and carry the required flag.
  canCastResonance?: boolean;
}

export const PARTY_SLOTS = 5;

export const PLAYER_START = { x: 1.5, y: 1.5, dir: 0 };

export const STEP_LENGTH = 0.9;

// Character ID -> downscaled AI-generated portrait URL.
// Public portraits live in public/portraits/ and are generated offline (see
// scripts/request-asset-gen.sh). Unknown character IDs resolve to undefined,
// letting the HUD fall back to the procedural atlas portrait instead of breaking.
export const PORTRAIT_URLS: Readonly<Record<string, string>> = {
  "saltwatch.brannoc-tull": "/portraits/brannoc-tull.png",
  "saltwatch.edda-vane": "/portraits/edda-vane.png",
  "saltwatch.ospra-kell": "/portraits/ospra-kell.png",
  "saltwatch.dain-harrow": "/portraits/dain-harrow.png",
  "briarwick.maud-wick": "/portraits/maud-wick.png",
  "briarwick.corin-brack": "/portraits/corin-brack.png",
  "briarwick.tessle-orr": "/portraits/tessle-orr.png",
  "briarwick.fenlow": "/portraits/fenlow.png",
  "thornhollow.ivo-marrow": "/portraits/ivo-marrow.png",
  "thornhollow.sella-quince": "/portraits/sella-quince.png",
  "thornhollow.rook-tallow": "/portraits/rook-tallow.png",
  "thornhollow.holloway": "/portraits/holloway.png",
  "highmarch.vera-stell": "/portraits/vera-stell.png",
  "highmarch.bram-coalfoot": "/portraits/bram-coalfoot.png",
  "highmarch.jessa-ironhand": "/portraits/jessa-ironhand.png",
  "highmarch.lorcan-pike": "/portraits/lorcan-pike.png",
  "highmarch.archivist-noll": "/portraits/archivist-noll.png",
  "emberfall.kesh-varn": "/portraits/kesh-varn.png",
  "emberfall.orla-cinder": "/portraits/orla-cinder.png",
  "emberfall.holt-ashby": "/portraits/holt-ashby.png",
  "emberfall.the-unhammered": "/portraits/the-unhammered.png",
  "stillmere.nerissa-vale": "/portraits/nerissa-vale.png",
  "stillmere.tobin-marsh": "/portraits/tobin-marsh.png",
  "stillmere.brother-calden": "/portraits/brother-calden.png",
  "stillmere.mira-latewater": "/portraits/mira-latewater.png",
  "lumenfall.dario-voss": "/portraits/dario-voss.png",
  "lumenfall.pella-sly": "/portraits/pella-sly.png",
  "lumenfall.master-quill": "/portraits/master-quill.png",
  "lumenfall.isolde-fen": "/portraits/isolde-fen.png",
  "lumenfall.garrick-dune": "/portraits/garrick-dune.png",
  "bonegate.ysolde-sarn": "/portraits/ysolde-sarn.png",
  "bonegate.anselm-crowe": "/portraits/anselm-crowe.png",
  "bonegate.rill": "/portraits/rill.png",
  "bonegate.voss-gravewarden": "/portraits/voss-gravewarden.png",
  "glassharbor.juniper-sable": "/portraits/juniper-sable.png",
  "glassharbor.lucien-marr": "/portraits/lucien-marr.png",
  "glassharbor.maren-thea": "/portraits/maren-thea.png",
  "mournhaven.cael-oss": "/portraits/cael-oss.png",
  "mournhaven.sister-morrow": "/portraits/sister-morrow.png",
  "mournhaven.nadia-vey": "/portraits/nadia-vey.png",
  // Player avatar (always the first party member).
  wayfarer: "/portraits/wayfarer.png",
} as const;

export function portraitUrl(characterId: string): string | undefined {
  return PORTRAIT_URLS[characterId] ?? undefined;
}

export interface SpriteInstance {
  id: string;
  x: number;
  y: number;
}

export interface SpriteRenderStats {
  visibleSprites: string[];
}

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  spriteId: string;
  // Distance at which the enemy can damage the player (melee reach).
  meleeReach: number;
  // Distance at which the player can melee-attack the enemy.
  playerMeleeReach: number;
  // Distance at which the player can ranged-attack the enemy.
  playerRangedReach: number;
  damage: number;
  damageIntervalSeconds: number;
  // How often the enemy moves one tile toward the player (seconds).
  moveIntervalSeconds: number;
}

export const PLAYER_SPEED = 20;

// ---------------------------------------------------------------------------
// Per-island content is loaded from per-island JSON data files under
// src/content/islands/*.json (see CNT-04). This file re-exports the values
// main.ts and hud.ts depend on, sourced from those JSON modules.
// ---------------------------------------------------------------------------

interface IslandJsonEnemy {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  spriteId: string;
  meleeReach: number;
  playerMeleeReach: number;
  playerRangedReach: number;
  damage: number;
  damageIntervalSeconds: number;
  moveIntervalSeconds: number;
}

interface IslandJsonSprite {
  id: string;
  x: number;
  y: number;
}

// Positioned monster spawn. `id` references an entry in `enemies[]`; the
// island's `sprites[]` array keeps rendering props/decor as before — this is
// the explicit monster layer so spawns are indicated in map data.
interface IslandJsonMonster {
  id: string;
  x: number;
  y: number;
}

// Container / loot entity, positioned like a sprite. `id` is a container
// template id such as "container.chest" or "container.urn". `loot` is the
// item id + quantity found inside.
interface IslandJsonContainerLoot {
  id: string;
  quantity: number;
}

interface IslandJsonContainer {
  id: string;
  x: number;
  y: number;
  loot: IslandJsonContainerLoot;
}

interface IslandJsonPickup {
  id: string;
  name: string;
  quantity: number;
}

// Per-island assets. Every path is an asset URL as passed to assetUrl()
// (e.g. "textures/saltwatch-wall.png"), so the loader can read them straight
// off the active island's JSON with no island name in code.
export interface IslandJsonAssets {
  // Sprite id prefix used by this island's creatures and props (e.g. "saltwatch.").
  spritePrefix: string;
  textures: {
    wall: string;
    floor: string;
    sky: string;
    wallVariants: readonly string[];
    floorVariants: readonly string[];
    floorWetVariants: readonly string[];
    // Per-cell-character texture overrides consumed by the raycaster's
    // floorTextures / wallTextures lookups, keyed by map cell character.
    wallTiles: Record<string, string>;
    floorTiles: Record<string, string>;
  };
}

interface IslandJsonVariant {
  map: readonly string[];
  sprites: readonly IslandJsonSprite[];
}

// Per-island progression/state (GPL-11): mutable flags and unlock ids owned
// by this island. Shipped empty in every island JSON (initial state); the
// save system mutates flags/unlocks at runtime (SaveSlot.island, save.ts).
export interface IslandJsonState {
  islandId: string;
  flags: Record<string, boolean>;
  unlocks: string[];
}

export interface IslandJson {
  width: number;
  height: number;
  // Map grid of cell characters. "0" = default walkable floor, "1" = default
  // wall (both unchanged). Texture-variant floor cells may use "g" (grass),
  // "d" (dirt), "s" (stone); every non-"1" cell is walkable. Wall texture
  // variants can be keyed per cell through the raycaster's wallTextures
  // lookup once the engine treats the chosen wall char as a wall.
  map: readonly string[];
  areaName: string;
  timeLabel: string;
  pickup: IslandJsonPickup;
  enemies: readonly IslandJsonEnemy[];
  sprites: readonly IslandJsonSprite[];
  // Explicitly positioned monster spawns (id references enemies[]).
  monsters?: readonly IslandJsonMonster[];
  // Positioned chest/loot containers.
  containers?: readonly IslandJsonContainer[];
  variants?: Record<string, IslandJsonVariant>;
  assets: IslandJsonAssets;
  state: IslandJsonState;
}

interface SaltwatchJson extends IslandJson {
  variants: { g: IslandJsonVariant; h: IslandJsonVariant; i: IslandJsonVariant };
}

import saltwatchRaw from "./islands/saltwatch.json";
import thornhollowRaw from "./islands/thornhollow.json";
import emberfallRaw from "./islands/emberfall.json";
import stillmereRaw from "./islands/stillmere.json";
import bonegateRaw from "./islands/bonegate.json";
import glassharborRaw from "./islands/glassharbor.json";
import mournhavenRaw from "./islands/mournhaven.json";
import highmarchRaw from "./islands/highmarch.json";
import lumenfallRaw from "./islands/lumenfall.json";
import briarwickRaw from "./islands/briarwick.json";

const saltwatch: SaltwatchJson = saltwatchRaw;
const thornhollow: IslandJson = thornhollowRaw;
const emberfall: IslandJson = emberfallRaw;
const stillmere: IslandJson = stillmereRaw;
const bonegate: IslandJson = bonegateRaw;
const glassharbor: IslandJson = glassharborRaw;
const mournhaven: IslandJson = mournhavenRaw;
const highmarch: IslandJson = highmarchRaw;
const lumenfall: IslandJson = lumenfallRaw;
const briarwick: IslandJson = briarwickRaw;

// All ten island JSON modules keyed by island id: the single source of truth
// for per-island content. main.ts and hud.ts keep consuming the SLICE_*
// exports above; island transitions go through loadIsland / getIslandConfig.
const ISLAND_JSONS: Readonly<Record<string, IslandJson>> = {
  saltwatch,
  thornhollow,
  emberfall,
  stillmere,
  bonegate,
  glassharbor,
  mournhaven,
  highmarch,
  lumenfall,
  briarwick,
};

// Every island id the game knows about, saltwatch (the default) first.
export const ISLAND_IDS: readonly string[] = Object.keys(ISLAND_JSONS);

// Resolves an island id to a concrete island: unknown ids and null fall back
// to Saltwatch, the default starting island.
export function resolveIslandId(id: string | null): string {
  return id !== null && id in ISLAND_JSONS ? id : "saltwatch";
}

// Loads the full per-island config for the given id (Saltwatch fallback for
// unknown/null ids). The save system uses this seam for island transitions.
export function loadIsland(id: string | null): IslandConfig {
  return islandConfig(ISLAND_JSONS[resolveIslandId(id)]);
}

// Saltwatch — default island (game begins here).
export const AREA_NAME = saltwatch.areaName;
export const TIME_LABEL = saltwatch.timeLabel;
export const SLICE_MAP: readonly string[] = saltwatch.map;
export const SLICE_SPRITES: readonly SpriteInstance[] = saltwatch.sprites;
// Saltwatch outdoor look variants (?look=g/h/i), carried over from the
// previous SLICE_MAP_G/H/I / SLICE_SPRITES_G/H/I constants.
export const SLICE_MAP_G: readonly string[] = saltwatch.variants.g.map;
export const SLICE_MAP_H: readonly string[] = saltwatch.variants.h.map;
export const SLICE_MAP_I: readonly string[] = saltwatch.variants.i.map;
export const SLICE_SPRITES_G: readonly SpriteInstance[] = saltwatch.variants.g.sprites;
export const SLICE_SPRITES_H: readonly SpriteInstance[] = saltwatch.variants.h.sprites;
export const SLICE_SPRITES_I: readonly SpriteInstance[] = saltwatch.variants.i.sprites;

// Thornhollow island.
export const AREA_NAME_THORNHOLLOW = thornhollow.areaName;
export const TIME_LABEL_THORNHOLLOW = thornhollow.timeLabel;
export const SLICE_MAP_THORNHOLLOW: readonly string[] = thornhollow.map;
export const SLICE_SPRITES_THORNHOLLOW: readonly SpriteInstance[] = thornhollow.sprites;

// Emberfall island.
export const AREA_NAME_EMBERFALL = emberfall.areaName;
export const TIME_LABEL_EMBERFALL = emberfall.timeLabel;
export const SLICE_MAP_EMBERFALL: readonly string[] = emberfall.map;
export const SLICE_SPRITES_EMBERFALL: readonly SpriteInstance[] = emberfall.sprites;

// Stillmere island.
export const AREA_NAME_STILLMERE = stillmere.areaName;
export const TIME_LABEL_STILLMERE = stillmere.timeLabel;
export const SLICE_MAP_STILLMERE: readonly string[] = stillmere.map;
export const SLICE_SPRITES_STILLMERE: readonly SpriteInstance[] = stillmere.sprites;

// Bonegate island.
export const AREA_NAME_BONEGATE = bonegate.areaName;
export const TIME_LABEL_BONEGATE = bonegate.timeLabel;
export const SLICE_MAP_BONEGATE: readonly string[] = bonegate.map;
export const SLICE_SPRITES_BONEGATE: readonly SpriteInstance[] = bonegate.sprites;

// Glassharbor island.
export const AREA_NAME_GLASSHARBOR = glassharbor.areaName;
export const TIME_LABEL_GLASSHARBOR = glassharbor.timeLabel;
export const SLICE_MAP_GLASSHARBOR: readonly string[] = glassharbor.map;
export const SLICE_SPRITES_GLASSHARBOR: readonly SpriteInstance[] = glassharbor.sprites;

// Mournhaven island.
export const AREA_NAME_MOURNHAVEN = mournhaven.areaName;
export const TIME_LABEL_MOURNHAVEN = mournhaven.timeLabel;
export const SLICE_MAP_MOURNHAVEN: readonly string[] = mournhaven.map;
export const SLICE_SPRITES_MOURNHAVEN: readonly SpriteInstance[] = mournhaven.sprites;

// Highmarch island.
export const AREA_NAME_HIGHMARCH = highmarch.areaName;
export const TIME_LABEL_HIGHMARCH = highmarch.timeLabel;
export const SLICE_MAP_HIGHMARCH: readonly string[] = highmarch.map;
export const SLICE_SPRITES_HIGHMARCH: readonly SpriteInstance[] = highmarch.sprites;

// Lumenfall island.
export const AREA_NAME_LUMENFALL = lumenfall.areaName;
export const TIME_LABEL_LUMENFALL = lumenfall.timeLabel;
export const SLICE_MAP_LUMENFALL: readonly string[] = lumenfall.map;
export const SLICE_SPRITES_LUMENFALL: readonly SpriteInstance[] = lumenfall.sprites;

// Briarwick island.
export const AREA_NAME_BRIARWICK = briarwick.areaName;
export const TIME_LABEL_BRIARWICK = briarwick.timeLabel;
export const SLICE_MAP_BRIARWICK: readonly string[] = briarwick.map;
export const SLICE_SPRITES_BRIARWICK: readonly SpriteInstance[] = briarwick.sprites;

// All enemy definitions across islands (saltwatch, then thornhollow, then
// emberfall). main.ts filters by spriteId prefix per island.
export const ENEMIES: readonly EnemyDef[] = [
  ...saltwatch.enemies,
  ...thornhollow.enemies,
  ...emberfall.enemies,
  ...stillmere.enemies,
  ...bonegate.enemies,
  ...glassharbor.enemies,
  ...mournhaven.enemies,
  ...highmarch.enemies,
  ...lumenfall.enemies,
  ...briarwick.enemies,
];

export function getSliceMap(look: string | null): readonly string[] {
  switch (look) {
    case "g": return saltwatch.variants.g.map;
    case "h": return saltwatch.variants.h.map;
    case "i": return saltwatch.variants.i.map;
    default: return saltwatch.map;
  }
}

// Returns the Thornhollow island slice map (60 rows × 61 cols).
export function getThornhollowMap(): readonly string[] {
  return thornhollow.map;
}

// Returns the Emberfall island slice map (60 rows × 61 cols).
export function getEmberfallMap(): readonly string[] {
  return emberfall.map;
}

// Returns the Stillmere island slice map (60 rows × 61 cols).
export function getStillmereMap(): readonly string[] {
  return stillmere.map;
}

// Returns the Bonegate island slice map (60 rows × 61 cols).
export function getBonegateMap(): readonly string[] {
  return bonegate.map;
}

// Returns the Glassharbor island slice map (60 rows × 61 cols).
export function getGlassharborMap(): readonly string[] {
  return glassharbor.map;
}

// Returns the Mournhaven island slice map (60 rows × 61 cols).
export function getMournhavenMap(): readonly string[] {
  return mournhaven.map;
}

// Returns the Highmarch island slice map (60 rows × 61 cols).
export function getHighmarchMap(): readonly string[] {
  return highmarch.map;
}

// Returns the Lumenfall island slice map (60 rows × 61 cols).
export function getLumenfallMap(): readonly string[] {
  return lumenfall.map;
}

// Returns the Briarwick island slice map (60 rows × 61 cols).
export function getBriarwickMap(): readonly string[] {
  return briarwick.map;
}

export interface IslandConfig {
  map: readonly string[];
  enemies: readonly EnemyDef[];
  sprites: readonly SpriteInstance[];
  pickup: PackItem;
  areaName: string;
  timeLabel: string;
  assets: IslandJsonAssets;
  spritePrefix: string;
  state: IslandJsonState;
}

function islandConfig(src: IslandJson): IslandConfig {
  return {
    map: src.map,
    enemies: src.enemies,
    sprites: src.sprites,
    pickup: src.pickup,
    areaName: src.areaName,
    timeLabel: src.timeLabel,
    assets: src.assets,
    spritePrefix: src.assets.spritePrefix,
    state: src.state,
  };
}

// Returns the full per-island config for a given island id. Unknown ids fall
// back to Saltwatch (the default starting island).
export function getIslandConfig(islandId: string | null): IslandConfig {
  return loadIsland(islandId);
}

export interface IslandView {
  config: IslandConfig;
  map: readonly string[];
  sprites: readonly SpriteInstance[];
}

// Resolves the active island's map, sprites and config for ?island=<id> and
// ?look=<look>. Only the default starting island defines look variants
// (?look=g/h/i); every other island uses its base map and sprites regardless
// of ?look. Unknown ids fall back to the default starting island.
export function getIslandView(islandId: string | null, look: string | null): IslandView {
  const config = getIslandConfig(islandId);
  const isDefaultIsland = islandId === null || islandId === "saltwatch";
  const map = isDefaultIsland ? getSliceMap(look) : config.map;
  const sprites = isDefaultIsland
    ? look === "g" ? SLICE_SPRITES_G : look === "h" ? SLICE_SPRITES_H : look === "i" ? SLICE_SPRITES_I : SLICE_SPRITES
    : config.sprites;
  return { config, map, sprites };
}

// Mutable party state (slot 0 filled; the rest empty until companions join).
export const PARTY: readonly PartyMember[] = [
  {
    characterId: "wayfarer",
    name: "Wayfarer",
    hp: 100,
    maxHp: 100,
    portraitSpriteId: "ui.portrait.wayfarer",
    alive: true,
    effect: "none",
    canCastResonance: true,
  },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none", canCastResonance: true },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none", canCastResonance: true },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
];

export const PACK_CAPACITY = 20;

export interface PackItem {
  id: string;
  name: string;
  quantity: number;
}
