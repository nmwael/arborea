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
export const AREA_NAME = "Saltwatch";
export const TIME_LABEL = "00:00";

export const PARTY: readonly PartyMember[] = [
  {
    characterId: "wayfarer",
    name: "Wayfarer",
    hp: 100,
    maxHp: 100,
    portraitSpriteId: "ui.portrait.wayfarer",
    alive: true,
    effect: "none",
  },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
  { characterId: "", name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
];

export const PACK_CAPACITY = 20;

export interface PackItem {
  id: string;
  name: string;
  quantity: number;
}

export const PICKUP: PackItem = {
  id: "reagent.saltglass",
  name: "Saltglass",
  quantity: 1,
} as const;

export const ENEMIES: readonly EnemyDef[] = [
  {
    id: "saltwatch.wretch",
    name: "Wretch",
    hp: 30,
    maxHp: 30,
    spriteId: "saltwatch.wretch",
    meleeReach: 1.5,
    playerMeleeReach: 1.5,
    playerRangedReach: 6,
    damage: 15,
    damageIntervalSeconds: 3,
    moveIntervalSeconds: 3,
  },
  {
    id: "saltwatch.drowned",
    name: "Drowned",
    hp: 45,
    maxHp: 45,
    spriteId: "saltwatch.drowned",
    meleeReach: 1.6,
    playerMeleeReach: 1.5,
    playerRangedReach: 6,
    damage: 20,
    damageIntervalSeconds: 3,
    moveIntervalSeconds: 4,
  },
  {
    id: "saltwatch.tide-husk",
    name: "Tide Husk",
    hp: 25,
    maxHp: 25,
    spriteId: "saltwatch.tide-husk",
    meleeReach: 1.4,
    playerMeleeReach: 1.5,
    playerRangedReach: 6,
    damage: 12,
    damageIntervalSeconds: 4,
    moveIntervalSeconds: 2,
  },
  {
    id: "saltwatch.brine-crawler",
    name: "Brine Crawler",
    hp: 20,
    maxHp: 20,
    spriteId: "saltwatch.brine-crawler",
    meleeReach: 1.3,
    playerMeleeReach: 1.5,
    playerRangedReach: 6,
    damage: 10,
    damageIntervalSeconds: 4,
    moveIntervalSeconds: 2,
  },
];

// The Saltwatch signal room: a west–east corridor with a walled-off alcove
// to the south. The bell-stump rests in the alcove, hidden from the entrance.
//
//   11111111
//   00000111   corridor: floor x=0..4, wall at x=5
//   01101111   alcove: wall at x=2 hides the stump at (3.5, 2.5)
//   11111111
export const SLICE_MAP: readonly string[] = [
  "1111111111111111111111111111111111111111111111111111111111111",
  "0000011111111111111111111111111111111111111111111111111111111",
  "1011111111111111111111111111111111111111111111111111111111111",
  "100000000000001111100000000000011111100000000000011111111111",
  "111000000000001111100000000000011111100000000000011111111111",
  "111000000000001111100000000000011111100000000000011111111111",
  "111000000000000000000000000000000000000000000000011111111111",
  "111000000000001111100000000000011111100000000000011111111111",
  "111000000000001111100000000000011111100000000000011111111111",
  "111111110111100011111111111111000111111111111111111111111111",
  "111111110111110011111111111111100111111111111111111111111111",
  "111111110111110011111111111111100111111111111111111111111111",
  "111111110111110011111111111111100111111111111111111111111111",
  "111111110111111111111111111111111111111111111111111111111111",
  "111000000000001111100000000000011111100000000000011111111111",
  "111000000000001111100000000000011111100000000000011111111111",
  "111000000000001111100000000000011111100000000000011111111111",
  "111000000000000000000000000000000000000000000000001111111111",
  "111000000000001111100000000000011111100000000000001111111111",
  "111000000000001111100000000000011111100000000000001111111111",
  "111000000000001111100000000000011100000000000000001111111111",
  "111111100001111111111111111110111100001111111111101111111111",
  "111111111101111111111111111110111111111111111111101111111111",
  "111111111101111111111111111110111111111111111111101111111111",
  "111111111101111111111111111110111111111111111111101111111111",
  "111111111101111111111111111110111111111111111111101111111111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111000000000000001111100000000000000111111000000000000001111",
  "111111111111111101111111111111111101111111111111110001111111",
  "111111111111111101111111111111111101111111111111110001111111",
  "111111111111111100111111111111110001111111111111110001111111",
  "111111111111111100111111111111110001111111111111111101111111",
  "111111111111111100111111111111110001111111111111111101111111",
  "111111111111111100111111111111110001111111111111111101111111",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111110000111111101111111111111111111111111111111111000011111",
  "111110000001111101111111111111111111111111111111111000011111",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000000000000000000000000000000000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111100000000000011111100000000000011111100000000000011",
  "111111111101111111111111111111111111111111111111111101111111",
  "111111110000111111111111111111111111111111111111111100001111",
  "111111110000111111111111111111111111111111111111111100001111",
  "111111111111111111111111111111111111111111111111111111111111",
  "111111111111111111111111111111111111111111111111111111111111",
  "111111111111111111111111111111111111111111111111111111111111",
  "111111111111111111111111111111111111111111111111111111111111",
];

// Gran Canaria map variants, derived from SLICE_MAP.
export const SLICE_MAP_G: readonly string[] = (() => {
  const rows = [...SLICE_MAP];
  // Open the west corridor one tile further (row 1, col 5: wall -> floor).
  rows[1] = "000000" + rows[1].slice(6);
  return rows;
})();

export const SLICE_MAP_H: readonly string[] = (() => {
  const rows = [...SLICE_MAP_G];
  // Row 2, cols 1-3: wall segment -> floor.
  rows[2] = rows[2].slice(0, 1) + "000" + rows[2].slice(4);
  return rows;
})();

export const SLICE_MAP_I: readonly string[] = (() => {
  const rows = [...SLICE_MAP_G];
  // Row 3, cols 2-4: floor -> single wall at col 3.
  rows[3] = rows[3].slice(0, 2) + "010" + rows[3].slice(5);
  return rows;
})();

export function getSliceMap(look: string | null): readonly string[] {
  switch (look) {
    case "g":
      return SLICE_MAP_G;
    case "h":
      return SLICE_MAP_H;
    case "i":
      return SLICE_MAP_I;
    default:
      return SLICE_MAP;
  }
}

export const SLICE_SPRITES: readonly SpriteInstance[] = [
  // Mobs — coastal wretch variants and tide-spawned creatures, spread across the ruin.
  { id: "saltwatch.wretch", x: 4.5, y: 1.5 },
  { id: "saltwatch.drowned", x: 22.5, y: 4.5 },
  { id: "saltwatch.tide-husk", x: 40.5, y: 4.5 },
  { id: "saltwatch.brine-crawler", x: 5.5, y: 15.5 },
  { id: "saltwatch.drowned", x: 44.5, y: 16.5 },
  { id: "saltwatch.tide-husk", x: 10.5, y: 28.5 },
  { id: "saltwatch.brine-crawler", x: 49.5, y: 28.5 },
  { id: "saltwatch.drowned", x: 53.5, y: 42.5 },
  { id: "saltwatch.tide-husk", x: 16.5, y: 50.5 },
  { id: "saltwatch.brine-crawler", x: 53.5, y: 50.5 },
  // Reagents.
  { id: "reagent.saltglass", x: 3.5, y: 1.5 },
  // Props.
  { id: "prop.bell-stump", x: 34.5, y: 37.5 },
  { id: "prop.rusted-lantern", x: 6.5, y: 7.5 },
  { id: "prop.salt-cairn", x: 6.5, y: 27.5 },
  { id: "prop.rusted-lantern", x: 45.5, y: 27.5 },
  { id: "prop.salt-cairn", x: 50.5, y: 35.5 },
  { id: "prop.rusted-lantern", x: 16.5, y: 42.5 },
];
