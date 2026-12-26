import { assetUrl } from "../systems/assets";
import { Assets, Texture } from "pixi.js";

export interface SpriteFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpriteAnim {
  frames: string[];
  fps: number;
  loop: boolean;
}

export interface SpriteDef {
  heightTiles: number;
  anims: Record<string, SpriteAnim>;
}

export interface SpriteAtlas {
  image: Texture;
  frames: Record<string, SpriteFrameRect>;
  sprites: Record<string, SpriteDef>;
}

export interface ParsedAtlas {
  imageName: string;
  size: { w: number; h: number };
  frames: Record<string, SpriteFrameRect>;
  sprites: Record<string, SpriteDef>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseAtlasManifest(raw: unknown): ParsedAtlas {
  if (!isRecord(raw)) throw new Error("Atlas manifest must be an object");
  const meta = raw.meta;
  if (!isRecord(meta) || typeof meta.image !== "string" || !isRecord(meta.size)) {
    throw new Error("Atlas manifest is missing meta.image or meta.size");
  }
  const sizeW = meta.size.w;
  const sizeH = meta.size.h;
  if (typeof sizeW !== "number" || typeof sizeH !== "number") {
    throw new Error("Atlas manifest meta.size must contain numeric w and h");
  }
  const rawFrames = raw.frames;
  const rawSprites = raw.sprites;
  if (!isRecord(rawFrames) || !isRecord(rawSprites)) {
    throw new Error("Atlas manifest must contain frames and sprites objects");
  }

  const frames: Record<string, SpriteFrameRect> = {};
  for (const [name, entry] of Object.entries(rawFrames)) {
    if (!isRecord(entry) || !isRecord(entry.frame)) {
      throw new Error(`Atlas frame "${name}" is missing its frame rectangle`);
    }
    const { x, y, w, h } = entry.frame;
    if (
      typeof x !== "number" ||
      typeof y !== "number" ||
      typeof w !== "number" ||
      typeof h !== "number"
    ) {
      throw new Error(`Atlas frame "${name}" has non-numeric dimensions`);
    }
    frames[name] = { x, y, w, h };
  }

  const sprites: Record<string, SpriteDef> = {};
  for (const [id, entry] of Object.entries(rawSprites)) {
    if (!isRecord(entry) || typeof entry.heightTiles !== "number" || !isRecord(entry.anims)) {
      throw new Error(`Sprite "${id}" is missing heightTiles or anims`);
    }
    const anims: Record<string, SpriteAnim> = {};
    for (const [animName, anim] of Object.entries(entry.anims)) {
      if (!isRecord(anim) || !Array.isArray(anim.frames) || typeof anim.fps !== "number") {
        throw new Error(`Sprite "${id}" animation "${animName}" is malformed`);
      }
      anims[animName] = {
        frames: anim.frames.filter((frame): frame is string => typeof frame === "string"),
        fps: anim.fps,
        loop: anim.loop !== false,
      };
    }
    sprites[id] = { heightTiles: entry.heightTiles, anims };
  }

  return { imageName: meta.image, size: { w: sizeW, h: sizeH }, frames, sprites };
}

export function resolveFrame(
  atlas: Pick<SpriteAtlas, "frames" | "sprites">,
  spriteId: string,
  animName: string | undefined,
  timeSeconds: number,
  phase = 0,
): SpriteFrameRect | null {
  const def = atlas.sprites[spriteId];
  if (!def) return null;
  const anim =
    (animName ? def.anims[animName] : undefined) ?? def.anims.idle ?? Object.values(def.anims)[0];
  if (!anim || anim.frames.length === 0) return null;
  const rawIndex = Math.floor(Math.max(0, timeSeconds + phase) * anim.fps);
  const frameIndex = anim.loop
    ? rawIndex % anim.frames.length
    : Math.min(anim.frames.length - 1, rawIndex);
  const frame = atlas.frames[anim.frames[frameIndex]];
  return frame ?? null;
}

export async function loadSpriteAtlas(baseUrl: string = assetUrl("sprites/")): Promise<SpriteAtlas> {
  const response = await fetch(`${baseUrl}atlas.json`);
  if (!response.ok) throw new Error(`Sprite atlas manifest request failed: ${response.status}`);
  const parsed = parseAtlasManifest(await response.json());
  const image = await Assets.load(`${baseUrl}${parsed.imageName}`);
  // Billboards are drawn several times larger than the 96 px frames: nearest keeps texels crisp (bilinear, the
  // PixiJS default, smeared every mob), matching the walls and floors.
  image.source.scaleMode = "nearest";
  return { image, frames: parsed.frames, sprites: parsed.sprites };
}
