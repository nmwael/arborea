export interface PlayerStats {
  hp: number;
  maxHp: number;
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
export const SLICE_MAP = [] as readonly string[];
export const SLICE_SPRITES: readonly SpriteInstance[] = [];
export const TIME_LABEL = "00:00";
