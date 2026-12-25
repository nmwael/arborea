import { Container, Rectangle, Sprite, Texture } from "pixi.js";

import { resolveFrame, type SpriteAtlas, type SpriteDef, type SpriteFrameRect } from "./spriteAtlas";

export interface SpriteInstance {
  id: string;
  x: number;
  y: number;
  anim?: string;
  phase?: number;
}

export interface SpriteRenderView {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  dir: number;
  fov: number;
  time: number;
  sprites: readonly SpriteInstance[];
}

export interface SpriteRenderStats {
  visibleSprites: string[];
  drawImageCalls: number;
}

export interface SpriteRenderer {
  draw(
    view: SpriteRenderView,
    atlas: SpriteAtlas,
    zBuffer: Float32Array,
    rayCount: number,
    stats?: SpriteRenderStats,
  ): Container;
}

interface ProjectedSprite {
  id: string;
  def: SpriteDef;
  frame: SpriteFrameRect;
  depth: number;
  screenX: number;
  left: number;
  width: number;
  height: number;
  top: number;
  floorY: number;
}

export function createSpriteRenderer(): SpriteRenderer {
  const pool: ProjectedSprite[] = [];

  return {
    draw(view, atlas, zBuffer, rayCount, stats) {
      // PixiJS replaces Canvas2D drawImage: the renderer now builds and returns
      // a Container of PIXI.Sprite billboards for the caller to composite.
      const container = new Container();
      if (stats) {
        stats.visibleSprites = stats.visibleSprites || [];
        stats.visibleSprites.length = 0;
      }
      if (view.sprites.length === 0 || view.width <= 0 || view.height <= 0) {
        return container;
      }

      const dirX = Math.cos(view.dir);
      const dirY = Math.sin(view.dir);
      const planeScale = Math.tan(view.fov / 2);
      const planeX = -dirY * planeScale;
      const planeY = dirX * planeScale;
      const invDet = 1 / (planeX * dirY - dirX * planeY);

      let count = 0;
      for (const sprite of view.sprites) {
        const def = atlas.sprites[sprite.id];
        if (!def) continue;
        const frame = resolveFrame(atlas, sprite.id, sprite.anim, view.time, sprite.phase ?? 0);
        if (!frame) continue;

        const relX = sprite.x - view.playerX;
        const relY = sprite.y - view.playerY;
        const transformX = invDet * (dirY * relX - dirX * relY);
        const depth = invDet * (-planeY * relX + planeX * relY);
        if (depth <= 0.05) continue;

        const wallHeight = view.height / depth;
        const spriteHeight = def.heightTiles * wallHeight;
        const spriteWidth = spriteHeight * (frame.w / frame.h);
        const screenX = (view.width / 2) * (1 + transformX / depth);
        const left = screenX - spriteWidth / 2;
        if (left + spriteWidth <= 0 || left >= view.width) continue;

        const floorY = view.height / 2 + wallHeight / 2;
        const top = floorY - spriteHeight;

        let slot = pool[count];
        if (!slot) {
          slot = {
            id: sprite.id,
            def,
            frame,
            depth,
            screenX,
            left,
            width: spriteWidth,
            height: spriteHeight,
            top,
            floorY,
          };
          pool[count] = slot;
        } else {
          slot.id = sprite.id;
          slot.def = def;
          slot.frame = frame;
          slot.depth = depth;
          slot.screenX = screenX;
          slot.left = left;
          slot.width = spriteWidth;
          slot.height = spriteHeight;
          slot.top = top;
          slot.floorY = floorY;
        }
        count += 1;
      }

      if (count === 0) return container;

      // Insertion sort far-to-near; stable and allocation-free for small sprite counts.
      for (let index = 1; index < count; index++) {
        const current = pool[index];
        let cursor = index - 1;
        while (cursor >= 0 && pool[cursor].depth < current.depth) {
          pool[cursor + 1] = pool[cursor];
          cursor -= 1;
        }
        pool[cursor + 1] = current;
      }

      for (let index = 0; index < count; index++) {
        const sprite = pool[index];
        const startCol = Math.max(0, Math.ceil(sprite.left));
        const endCol = Math.min(view.width, Math.floor(sprite.left + sprite.width));
        if (endCol <= startCol) continue;

        // Occlusion testing against the z-buffer: the sprite is only emitted when
        // at least one screen column in its span is not blocked by a closer wall.
        let visible = false;
        for (let col = startCol; col < endCol; col++) {
          const rayIndex = Math.min(rayCount - 1, Math.floor((col * rayCount) / view.width));
          if (zBuffer[rayIndex] > sprite.depth) {
            visible = true;
            break;
          }
        }
        if (!visible) continue;

        // Texture.frame is read-only in PixiJS v8, so each billboard gets its own
        // Texture sharing the atlas source but cropped to its resolved frame.
        const frameTex = new Texture({
          source: atlas.image.source,
          frame: new Rectangle(sprite.frame.x, sprite.frame.y, sprite.frame.w, sprite.frame.h),
        });
        frameTex.update();

        const billboard = new Sprite(frameTex);
        billboard.anchor.x = 0.5;
        billboard.anchor.y = 1;
        billboard.position.x = sprite.screenX;
        billboard.position.y = sprite.floorY;
        billboard.width = sprite.width;
        billboard.height = sprite.height;
        container.addChild(billboard);

        if (stats) stats.visibleSprites.push(sprite.id);
      }

      return container;
    },
  };
}
