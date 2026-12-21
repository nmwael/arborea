export interface PlayerStats {
  hp: number;
  maxHp: number;
}

export type EffectKind = "none" | "damage" | "heal" | "fallen";

export interface PartyMember extends PlayerStats {
  name: string;
  portraitSpriteId: string;
  alive: boolean;
  effect: EffectKind;
}

export const PARTY_SLOTS = 5;

export const PLAYER_START = { x: 1.5, y: 1.5, dir: 0 };

export const STEP_LENGTH = 0.9;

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
    name: "Wayfarer",
    hp: 100,
    maxHp: 100,
    portraitSpriteId: "ui.portrait.wayfarer",
    alive: true,
    effect: "none",
  },
  { name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
  { name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
  { name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
  { name: "", hp: 0, maxHp: 0, portraitSpriteId: "", alive: false, effect: "none" },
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
];

// The Saltwatch signal room: a west–east corridor with a walled-off alcove
// to the south. The bell-stump rests in the alcove, hidden from the entrance.
//
//   11111111
//   00000111   corridor: floor x=0..4, wall at x=5
//   01101111   alcove: wall at x=2 hides the stump at (3.5, 2.5)
//   11111111
export const SLICE_MAP: readonly string[] = [
  "11111111",
  "00000111",
  "01101111",
  "11111111",
];

export const SLICE_SPRITES: readonly SpriteInstance[] = [
  { id: "saltwatch.wretch", x: 4.5, y: 1.5 },
  { id: "reagent.saltglass", x: 3.5, y: 1.5 },
  { id: "prop.bell-stump", x: 3.5, y: 2.5 },
];