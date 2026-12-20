export interface PlayerStats {
  hp: number;
  maxHp: number;
}

export interface PartyMember extends PlayerStats {
  name: string;
  portraitSpriteId: string;
}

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

export const PLAYER_SPEED = 20;
export const AREA_NAME = "Saltwatch";
export const TIME_LABEL = "00:00";

export const PARTY: readonly PartyMember[] = [
  {
    name: "Wayfarer",
    hp: 100,
    maxHp: 100,
    portraitSpriteId: "ui.portrait.wayfarer",
  },
];

export const PICKUP = {
  spriteId: "reagent.saltglass",
  itemName: "Saltglass",
  reach: 1.5,
} as const;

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