import { createSpriteRenderer, type SpriteInstance, type SpriteRenderStats } from "./sprites";
import type { SpriteAtlas } from "./spriteAtlas";

export interface RaycasterView {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  dir: number;
  map: readonly string[];
  time: number;
  sprites: readonly SpriteInstance[];
}

export interface RenderOptions {
  atlas?: SpriteAtlas | null;
  stats?: SpriteRenderStats;
  wallTexture?: CanvasImageSource | null;
  floorTexture?: CanvasImageSource | null;
  wallTextureVariants?: CanvasImageSource[] | null;
  floorTextureVariants?: CanvasImageSource[] | null;
  skyTexture?: CanvasImageSource | null;
  ceilingTexture?: CanvasImageSource | null;
  wallTextures?: Record<string, CanvasImageSource | null> | null;
  billboardProps?: readonly { x: number; y: number; spriteId: string }[] | null;
}

export interface RaycasterRenderer {
  render(ctx: CanvasRenderingContext2D, view: RaycasterView, options?: RenderOptions): void;
}

const FOV = Math.PI / 3;
const MAX_DISTANCE = 20;

function isWall(map: readonly string[], x: number, y: number): boolean {
  const row = map[y];
  if (row === undefined) return true;
  const cell = row[x];
  return cell === undefined || cell === "1";
}

function textureSize(tex: CanvasImageSource | null | undefined): { w: number; h: number } {
  if (!tex) return { w: 0, h: 0 };
  const el = tex as unknown as { width?: number; height?: number };
  return { w: el.width ?? 0, h: el.height ?? 0 };
}

function texelX(frac: number, size: number): number {
  const x = Math.floor(frac * size);
  return Math.min(size - 1, Math.max(0, x));
}

function texelY(frac: number, size: number): number {
  const y = Math.floor(frac * size);
  return Math.min(size - 1, Math.max(0, y));
}

// Deterministic per-cell texture variant index from integer coordinates.
// ((x * 31 + y * 17) % n + n) % n keeps the result in [0, n) even for
// negative cell coordinates, so the same cell always picks the same variant.
function variantIndex(x: number, y: number, n: number): number {
  return ((x * 31 + y * 17) % n + n) % n;
}

export function createRaycasterRenderer(): RaycasterRenderer {
  let zBuffer = new Float32Array(0);
  let cachedHeight = -1;
  let ceilingGradient: CanvasGradient | null = null;
  let floorGradient: CanvasGradient | null = null;
  const spriteRenderer = createSpriteRenderer();

  return {
    render(ctx, view, options) {
      const { width, height, playerX, playerY, dir, map } = view;
      if (width <= 0 || height <= 0) return;

      if (cachedHeight !== height) {
        cachedHeight = height;
        ceilingGradient = ctx.createLinearGradient(0, 0, 0, height / 2);
        ceilingGradient.addColorStop(0, "#111827");
        ceilingGradient.addColorStop(1, "#2b2f3a");
        floorGradient = ctx.createLinearGradient(0, height / 2, 0, height);
        floorGradient.addColorStop(0, "#28231e");
        floorGradient.addColorStop(1, "#0e0d0c");
      }

      ctx.fillStyle = ceilingGradient!;
      ctx.fillRect(0, 0, width, height / 2);
      ctx.fillStyle = floorGradient!;
      ctx.fillRect(0, height / 2, width, height / 2);

      const rayCount = Math.max(1, Math.floor(width / 2));
      if (zBuffer.length !== rayCount) zBuffer = new Float32Array(rayCount);

      // Per-render-pass draw call counter, reset here and accumulated by the
      // sprite renderer via the shared `stats` object.
      let drawImageCalls = 0;
      if (options?.stats) options.stats.drawImageCalls = 0;

      const dirX = Math.cos(dir);
      const dirY = Math.sin(dir);
      const planeScale = Math.tan(FOV / 2);
      const planeX = -dirY * planeScale;
      const planeY = dirX * planeScale;
      const stripeWidth = width / rayCount + 1;

      // Nearest-neighbor (pixelated) sampling for wall and floor textures.
      ctx.imageSmoothingEnabled = false;

      const wallTex = options?.wallTexture ?? null;
      const floorTex = options?.floorTexture ?? null;
      const skyTex = options?.skyTexture ?? null;
      const ceilingTex = options?.ceilingTexture ?? null;
      const floorSize = textureSize(floorTex);
      const skySize = textureSize(skyTex);
      const ceilingSize = textureSize(ceilingTex);

      // Resolves the wall texture for a single column. When `wallTextureVariants`
      // is provided and non-empty a variant is chosen deterministically by hashing
      // the cell coordinates; otherwise the per-cell `wallTextures` lookup
      // applies, then the legacy single `wallTexture`, then null (solid color).
      function columnWallTex(mapX: number, mapY: number): CanvasImageSource | null {
        const wallVariants = options?.wallTextureVariants ?? null;
        if (wallVariants && wallVariants.length > 0) {
          return wallVariants[variantIndex(mapX, mapY, wallVariants.length)] ?? null;
        }
        const wallTextures = options?.wallTextures ?? null;
        if (wallTextures) {
          const cell = map[mapY]?.[mapX];
          return wallTextures[cell ?? ""] ?? null;
        }
        return wallTex;
      }

      for (let index = 0; index < rayCount; index++) {
        const cameraX = 2 * ((index + 0.5) / rayCount) - 1;
        const rayDirX = dirX + planeX * cameraX;
        const rayDirY = dirY + planeY * cameraX;

        let mapX = Math.floor(playerX);
        let mapY = Math.floor(playerY);
        const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
        const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

        let stepX: number;
        let stepY: number;
        let sideDistX: number;
        let sideDistY: number;
        if (rayDirX < 0) {
          stepX = -1;
          sideDistX = (playerX - mapX) * deltaDistX;
        } else {
          stepX = 1;
          sideDistX = (mapX + 1 - playerX) * deltaDistX;
        }
        if (rayDirY < 0) {
          stepY = -1;
          sideDistY = (playerY - mapY) * deltaDistY;
        } else {
          stepY = 1;
          sideDistY = (mapY + 1 - playerY) * deltaDistY;
        }

        let hit = false;
        let side = 0;
        let steps = 0;
        while (steps < 128) {
          steps += 1;
          if (sideDistX < sideDistY) {
            sideDistX += deltaDistX;
            mapX += stepX;
            side = 0;
          } else {
            sideDistY += deltaDistY;
            mapY += stepY;
            side = 1;
          }
          if (isWall(map, mapX, mapY)) {
            hit = true;
            break;
          }
          if (Math.min(sideDistX, sideDistY) > MAX_DISTANCE) break;
        }

        let perp = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
        if (!hit || !Number.isFinite(perp) || perp <= 0) perp = MAX_DISTANCE;
        perp = Math.min(Math.max(perp, 0.01), MAX_DISTANCE);
        zBuffer[index] = perp;

        const wallHeight = Math.min(height, height / perp);
        const wallTop = (height - wallHeight) / 2;
        const stripeX = (index / rayCount) * width;
        const hitX = playerX + perp * rayDirX;
        const hitY = playerY + perp * rayDirY;

        // Sky panorama above the wall horizon. Scrolls horizontally with the
        // view angle and wraps when dir passes 0 / 2π. Drawn as one vertical
        // 1px slice per column stretched to fill the sky area, instead of
        // per-row strips (which was ~64k drawImage calls per frame).
        if (skyTex && skySize.w > 0 && skySize.h > 0 && wallTop > 0) {
          const skyAngle = dir + cameraX * (FOV / 2);
          const skyU = ((skyAngle / (2 * Math.PI)) % 1 + 1) % 1;
          const srcX = texelX(skyU, skySize.w);
          ctx.drawImage(
            skyTex,
            srcX,
            0,
            1,
            skySize.h,
            stripeX,
            0,
            stripeWidth,
            wallTop,
          );
          drawImageCalls += 1;
        }

        // Ceiling texture above the wall horizon. Per-row casting mirrors the
        // floor: each ceiling row is cast to a world-space point interpolated
        // between the wall hit point (distance `perp` at the wall top) and the
        // player position (distance 1 at the screen's top edge), then the
        // ceiling texture UV comes from that point's fractional coordinates.
        // Drawn over the sky panorama, so a ceiling texture replaces the
        // sky/gradient in the ceiling area when provided.
        if (
          ceilingTex &&
          ceilingSize.w > 0 &&
          ceilingSize.h > 0 &&
          wallTop > 0
        ) {
          const stripHeight = 16;
          for (let screenY = 0; screenY < wallTop; screenY += stripHeight) {
            const drawHeight = Math.min(stripHeight, wallTop - screenY);
            const currentDist = height / (height - 2 * screenY);
            const weight = currentDist / perp;
            const ceilX = weight * hitX + (1.0 - weight) * playerX;
            const ceilY = weight * hitY + (1.0 - weight) * playerY;
            const srcX = texelX(ceilX - Math.floor(ceilX), ceilingSize.w);
            const srcY = texelY(ceilY - Math.floor(ceilY), ceilingSize.h);
            ctx.drawImage(
              ceilingTex,
              srcX,
              srcY,
              1,
              1,
              stripeX,
              screenY,
              stripeWidth,
              drawHeight,
            );
            drawImageCalls += 1;
          }
        }

        // Per-cell wall texture: keyed by the map cell character, falling back
        // to the legacy single wallTexture, then to solid color.
        const cellWallTex = columnWallTex(mapX, mapY);
        const cellWallSize = textureSize(cellWallTex);
        if (cellWallTex && cellWallSize.w > 0 && cellWallSize.h > 0) {
          // U: fractional offset along the wall at the hit point. V: the
          // vertical screen position within the wall, sampled as horizontal
          // strips. wallTop samples the bottom texture row,
          // wallTop+wallHeight samples the top row.
          const wallU = side === 0 ? hitY : hitX;
          const srcX = texelX(wallU - Math.floor(wallU), cellWallSize.w);
          const stripHeight = 16;
          const numStrips = Math.ceil(wallHeight / stripHeight);
          for (let s = 0; s < numStrips; s++) {
            const screenY = wallTop + s * stripHeight;
            const drawHeight = Math.min(
              stripHeight,
              wallTop + wallHeight - screenY,
            );
            const distRatio =
              (screenY - wallTop) / Math.max(wallHeight, 1);
            const wallV = Math.floor(
              (1.0 - distRatio) * (cellWallSize.h - 1),
            );
            const srcY = Math.max(
              0,
              Math.min(cellWallSize.h - 1, wallV),
            );
            ctx.drawImage(
              cellWallTex,
              srcX,
              srcY,
              1,
              1,
              stripeX,
              screenY,
              stripeWidth,
              drawHeight,
            );
            drawImageCalls += 1;
          }
        } else {
          const shade = Math.max(0.15, 1 - perp / 12) * (side === 1 ? 0.82 : 1);
          ctx.fillStyle = `rgb(${Math.floor(126 * shade)}, ${Math.floor(108 * shade)}, ${Math.floor(84 * shade)})`;
          ctx.fillRect(stripeX, wallTop, stripeWidth, wallHeight);
        }

        const floorTop = wallTop + wallHeight;

        // Per-cell floor texture variant, hashed from the hit cell. Falls back
        // to the single `floorTexture`, then to no floor texture (solid color).
        let cellFloorTex = floorTex;
        let cellFloorSize = floorSize;
        const floorVariants = options?.floorTextureVariants;
        if (floorVariants && floorVariants.length > 0) {
          const variant =
            floorVariants[
              variantIndex(Math.floor(hitX), Math.floor(hitY), floorVariants.length)
            ];
          if (variant) {
            cellFloorTex = variant;
            cellFloorSize = textureSize(variant);
          }
        }

        if (
          cellFloorTex &&
          cellFloorSize.w > 0 &&
          cellFloorSize.h > 0 &&
          floorTop < height
        ) {
          // Per-row floor casting: the texture UV at each screen row comes from
          // the world-space floor point at that row, interpolated between the
          // player position and the wall hit point by distance. The horizon
          // sits at screen centre, so a row's distance is
          // `height / (2y - height)`, which equals `perp` exactly at the wall
          // base (floorTop), keeping the interpolation anchored to the hit
          // point instead of reusing a single hit-point UV for every row.
          const stripHeight = 32;
          for (let screenY = floorTop; screenY < height; screenY += stripHeight) {
            const drawHeight = Math.min(stripHeight, height - screenY);
            const currentDist = height / (2 * screenY - height);
            const weight = currentDist / perp;
            const floorX = weight * hitX + (1.0 - weight) * playerX;
            const floorY = weight * hitY + (1.0 - weight) * playerY;
            const srcX = texelX(floorX - Math.floor(floorX), cellFloorSize.w);
            const srcY = texelY(floorY - Math.floor(floorY), cellFloorSize.h);
            ctx.drawImage(
              cellFloorTex,
              srcX,
              srcY,
              1,
              1,
              stripeX,
              screenY,
              stripeWidth,
              drawHeight,
            );
            drawImageCalls += 1;
          }
        }
      }

      // Hand the accumulated raycaster draw count to the sprite renderer so it
      // continues incrementing the same shared counter for sprite billboards.
      if (options?.stats) {
        options.stats.drawImageCalls = drawImageCalls;
      }

      // Merge ground-anchored billboard props into the sprite stream so they
      // are depth-sorted with other sprites and occluded by walls via zBuffer.
      // Anchored to the floor by the sprite renderer (bottom at floor level).
      let allSprites = view.sprites;
      const billboards = options?.billboardProps;
      if (billboards && billboards.length) {
        const merged: SpriteInstance[] = [];
        merged.push(...view.sprites);
        for (const prop of billboards) {
          merged.push({ id: prop.spriteId, x: prop.x, y: prop.y });
        }
        allSprites = merged;
      }

      if (options?.atlas) {
        spriteRenderer.draw(
          ctx,
          {
            width,
            height,
            playerX,
            playerY,
            dir,
            fov: FOV,
            time: view.time,
            sprites: allSprites,
          },
          options.atlas,
          zBuffer,
          rayCount,
          options.stats,
        );
      } else if (options?.stats) {
        options.stats.visibleSprites.length = 0;
      }
    },
  };
}
