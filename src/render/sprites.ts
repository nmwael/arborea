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
    ctx: CanvasRenderingContext2D,
    view: SpriteRenderView,
    atlas: SpriteAtlas,
    zBuffer: Float32Array,
    rayCount: number,
    stats?: SpriteRenderStats,
  ): void;
}

interface ProjectedSprite {
  id: string;
  def: SpriteDef;
  frame: SpriteFrameRect;
  depth: number;
  screenX: number;
  left: number;
  width: number;
  top: number;
  floorY: number;
}

export function createSpriteRenderer(): SpriteRenderer {
  const pool: ProjectedSprite[] = [];

  return {
    draw(ctx, view, atlas, zBuffer, rayCount, stats) {
      if (stats) {
        stats.visibleSprites.length = 0;
      }
      if (view.sprites.length === 0 || view.width <= 0 || view.height <= 0) return;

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
            top: 0,
            floorY: 0,
          };
          pool[count] = slot;
        }
        const floorY = view.height / 2 + wallHeight / 2;
        slot.id = sprite.id;
        slot.def = def;
        slot.frame = frame;
        slot.depth = depth;
        slot.screenX = screenX;
        slot.left = left;
        slot.width = spriteWidth;
        slot.floorY = floorY;
        slot.top = floorY - spriteHeight;
        count += 1;
      }

      if (count === 0) return;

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

      ctx.imageSmoothingEnabled = false;
      for (let index = 0; index < count; index++) {
        const sprite = pool[index];
        const startCol = Math.max(0, Math.ceil(sprite.left));
        const endCol = Math.min(view.width, Math.floor(sprite.left + sprite.width));
        if (endCol <= startCol) continue;

        const destY = Math.round(sprite.top);
        const destBottom = Math.round(sprite.floorY);
        const destHeight = Math.max(1, destBottom - destY);
        let drewAny = false;
        let col = startCol;

        while (col < endCol) {
          const rayIndex = Math.min(rayCount - 1, Math.floor((col * rayCount) / view.width));
          if (zBuffer[rayIndex] <= sprite.depth) {
            col += 1;
            continue;
          }
          const runStart = col;
          while (col < endCol) {
            const runRay = Math.min(rayCount - 1, Math.floor((col * rayCount) / view.width));
            if (zBuffer[runRay] <= sprite.depth) break;
            col += 1;
          }
          const runEnd = col;
          const sourceX = sprite.frame.x + ((runStart - sprite.left) / sprite.width) * sprite.frame.w;
          const sourceWidth = ((runEnd - runStart) / sprite.width) * sprite.frame.w;
          ctx.drawImage(
            atlas.image,
            sourceX,
            sprite.frame.y,
            sourceWidth,
            sprite.frame.h,
            runStart,
            destY,
            runEnd - runStart,
            destHeight,
          );
          drewAny = true;
          if (stats) stats.drawImageCalls += 1;
        }

        if (drewAny && stats) stats.visibleSprites.push(sprite.id);
      }
    },
  };
}
