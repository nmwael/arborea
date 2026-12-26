import { isWallCell, wallScale } from "../gameplay/cells";
import { Container, Rectangle, SCALE_MODES, Sprite, Texture } from "pixi.js";

import { createGpuSurfaces, floorTileGrid, gpuSurfacesAvailable, MAX_TILES, packColumn, type GpuSurfaces } from "./gpuSurfaces";
import { createFramebuffer, mipChainFor, sampleChain, skyRow, type Framebuffer, type MipChain, makeLighter, makeSkyLighter } from "./surfaces";
import { billboardTint, type LightState } from "../game/timeOfDay";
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
  wallTexture?: Texture | null;
  floorTexture?: Texture | null;
  wallTextureVariants?: Texture[] | null;
  floorTextureVariants?: Texture[] | null;
  skyTexture?: Texture | null;
  ceilingTexture?: Texture | null;
  wallTextures?: Record<string, Texture | null> | null;
  floorTextures?: Record<string, Texture | null> | null;
  billboardProps?: readonly { x: number; y: number; spriteId: string }[] | null;
  /** Time-of-day light; omitted = the unmodified art (noon). */
  light?: LightState | null;
}

export interface RaycasterRenderer {
  render(view: RaycasterView, options?: RenderOptions): Container;
}

const FOV = Math.PI / 3;
const MAX_DISTANCE = 20;

function isWall(map: readonly string[], x: number, y: number): boolean {
  const row = map[y];
  if (row === undefined) return true;
  const cell = row[x];
  return isWallCell(cell);
}

function textureSize(tex: Texture | null | undefined): { w: number; h: number } {
  if (!tex) return { w: 0, h: 0 };
  return { w: tex.source.width, h: tex.source.height };
}

// Switch a texture source from PixiJS's default nearest-neighbor filtering
// to linear filtering so stretched wall/floor/sky/ceiling strips sample
// smoothly instead of pixelating. Idempotent and safe to call each frame.
function setLinear(tex: Texture | null | undefined): void {
  if (tex?.source) tex.source.scaleMode = SCALE_MODES.LINEAR;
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
  const spriteRenderer = createSpriteRenderer();

  // Strip texture cache keyed by (source, frameX, frameY). PixiJS v8 makes
  // Texture.frame read-only, so each 1px strip is a Texture sharing the base
  // source cropped to a Rectangle frame. Caching by frame rect means a strip
  // texture is allocated once and reused across columns and frames instead of
  // being reallocated for every strip every render pass. A nested
  // Map<source, Map<x, Map<y, Texture>>> avoids per-lookup string keys on the
  // hot path.
  const stripTextureCache = new Map<Texture["source"], Map<number, Map<number, Texture>>>();

  function getStripTexture(source: Texture["source"], frameX: number, frameY: number): Texture {
    let byX = stripTextureCache.get(source);
    if (!byX) {
      byX = new Map();
      stripTextureCache.set(source, byX);
    }
    let byY = byX.get(frameX);
    if (!byY) {
      byY = new Map();
      byX.set(frameX, byY);
    }
    let texture = byY.get(frameY);
    if (!texture) {
      texture = new Texture({
        source,
        frame: new Rectangle(frameX, frameY, 1, 1),
      });
      byY.set(frameY, texture);
    }
    return texture;
  }

  // Pooled PIXI.Sprite strip nodes reclaimed from the previous frame's
  // container so a render pass does not allocate a fresh Sprite per strip.
  const stripPool: Sprite[] = [];
  let stripContainer: Container | null = null;

  // Per-pixel path (see surfaces.ts): walls, floor, ceiling and sky are sampled from mip chains into one
  // framebuffer texture instead of one single-texel sprite per strip. Used whenever the textures' pixels are
  // readable (a browser); the strip sprites below remain the fallback (unit tests, no 2D canvas).
  let framebuffer: Framebuffer | null = null;
  let framebufferSprite: Sprite | null = null;
  let framebufferUnavailable = false;

  // GPU path (gpuSurfaces.ts): a fragment shader over one mipmapped atlas. Preferred whenever WebGL2 is available.
  let gpu: GpuSurfaces | null = null;
  let gpuDisabled = false;
  let gridSig: unknown[] = [];

  function acquireFramebuffer(width: number, height: number, textures: (Texture | null | undefined)[]): Framebuffer | null {
    if (framebufferUnavailable) return null;
    let any = false;
    for (const tex of textures) {
      if (!tex) continue;
      any = true;
      if (!mipChainFor(tex)) return null;
    }
    if (!any) return null;
    const w = Math.floor(width);
    const h = Math.floor(height);
    if (!framebuffer || framebuffer.width !== w || framebuffer.height !== h) {
      framebuffer?.texture.destroy(true);
      framebuffer = createFramebuffer(w, h);
      framebufferSprite = framebuffer ? new Sprite(framebuffer.texture) : null;
      if (!framebuffer) framebufferUnavailable = true;
    }
    return framebuffer;
  }

  function takeStripSprite(texture: Texture): Sprite {
    let sprite = stripPool.pop();
    if (!sprite) {
      sprite = new Sprite(texture);
    } else {
      sprite.texture = texture;
    }
    return sprite;
  }

  return {
    render(view, options) {
      const { width, height, playerX, playerY, dir, map } = view;
      let container = stripContainer;
      if (!container) {
        container = new Container();
        stripContainer = container;
      } else {
        // Reclaim strip sprites from the previous frame so they can be reused
        // instead of allocating a fresh Sprite (and Texture) for every strip
        // every render pass.
        const previous = container.children.slice();
        container.removeChildren();
        for (const child of previous) {
          if (child instanceof Sprite && child !== framebufferSprite) stripPool.push(child);
        }
      }
      if (width <= 0 || height <= 0) return container;

      const rayCount = Math.max(1, Math.floor(width / 2));
      if (zBuffer.length !== rayCount) zBuffer = new Float32Array(rayCount);

      // Per-render-pass sprite/draw call counter, reset here and accumulated by
      // the sprite renderer via the shared `stats` object.
      let drawImageCalls = 0;
      if (options?.stats) options.stats.drawImageCalls = 0;

      const dirX = Math.cos(dir);
      const dirY = Math.sin(dir);
      const planeScale = Math.tan(FOV / 2);
      const planeX = -dirY * planeScale;
      const planeY = dirX * planeScale;
      const stripeWidth = width / rayCount + 1;

      const wallTex = options?.wallTexture ?? null;
      const floorTex = options?.floorTexture ?? null;
      const skyTex = options?.skyTexture ?? null;
      const ceilingTex = options?.ceilingTexture ?? null;
      setLinear(wallTex);
      setLinear(floorTex);
      setLinear(skyTex);
      setLinear(ceilingTex);
      const wallVariants = options?.wallTextureVariants ?? null;
      if (wallVariants) {
        for (const tex of wallVariants) setLinear(tex);
      }
      const floorVariants = options?.floorTextureVariants ?? null;
      if (floorVariants) {
        for (const tex of floorVariants) setLinear(tex);
      }
      // Per-cell texture records (keyed by map cell char) are resolved per
      // column below, so switch their sources to linear filtering once per
      // frame here. `for...in` avoids a per-frame array allocation.
      const wallTexCells = options?.wallTextures ?? null;
      if (wallTexCells) {
        for (const key in wallTexCells) setLinear(wallTexCells[key]);
      }
      const floorTexCells = options?.floorTextures ?? null;
      if (floorTexCells) {
        for (const key in floorTexCells) setLinear(floorTexCells[key]);
      }
      const floorSize = textureSize(floorTex);
      const skySize = textureSize(skyTex);
      const ceilingSize = textureSize(ceilingTex);

      // Resolves the wall texture for a single column. When `wallTextureVariants`
      // is provided and non-empty a variant is chosen deterministically by hashing
      // the cell coordinates; otherwise the per-cell `wallTextures` lookup
      // applies, then the legacy single `wallTexture`, then null.
      function columnWallTex(mapX: number, mapY: number): Texture | null {
        // A cell char with its own wall texture (cliff, forest) wins over the hashed brick variants.
        const own = options?.wallTextures?.[map[mapY]?.[mapX] ?? ""];
        if (own) return own;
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

      const rasterTextures: (Texture | null | undefined)[] = [wallTex, floorTex, skyTex, ceilingTex];
      if (wallVariants) rasterTextures.push(...wallVariants);
      if (floorVariants) rasterTextures.push(...floorVariants);
      if (wallTexCells) for (const key in wallTexCells) rasterTextures.push(wallTexCells[key]);
      if (floorTexCells) for (const key in floorTexCells) rasterTextures.push(floorTexCells[key]);
      let gpuMode = false;
      if (!gpuDisabled && gpuSurfacesAvailable()) {
        try {
          // the sky has its own sampler (wide panorama, wraps horizontally); everything else shares the atlas
          const list = [...new Set(rasterTextures.filter((t): t is Texture => Boolean(t) && t !== skyTex))];
          gpuMode = (list.length > 0 || Boolean(skyTex)) && list.length <= MAX_TILES && (gpu ??= createGpuSurfaces()).prepare(list) && (gpu.setSky(skyTex), true);
        } catch (error) {
          gpuDisabled = true;
          console.warn("GPU surfaces unavailable, using the CPU renderer:", error);
        }
      }
      const fb = gpuMode ? null : acquireFramebuffer(width, height, rasterTextures);
      const lighter = options?.light ? makeLighter(options.light, MAX_DISTANCE) : null;
      const skyLighter = options?.light ? makeSkyLighter(options.light) : null;
      const skyChain: MipChain | null = skyTex ? mipChainFor(skyTex) : null;
      // The game passes the sky image as the ceiling texture too; a tiled ceiling of a non-tiling panorama shows
      // seams, so a ceiling that is the sky texture is drawn as sky.
      const ceilingChain: MipChain | null = ceilingTex && ceilingTex !== skyTex ? mipChainFor(ceilingTex) : null;
      const colWorld = planeScale * (2 / rayCount); // world distance between neighbouring rays, per unit of distance
      let gpuColumns: Uint8Array | null = null;
      const gpuFrame = {
        width,
        height,
        playerX,
        playerY,
        dirX,
        dirY,
        planeX,
        planeY,
        fov: FOV,
        rayCount,
        hasSky: Boolean(skyTex),
        light: options?.light ?? null,
        ceilTile: gpu && ceilingTex && ceilingTex !== skyTex ? gpu.tileOf(ceilingTex) : -1,
      };
      if (gpuMode && gpu) {
        const g = gpu;
        const sig = [map, floorTex, floorVariants, floorTexCells, g.generation()];
        if (sig.length !== gridSig.length || sig.some((v, i) => v !== gridSig[i])) {
          gridSig = sig;
          const w = Math.max(1, ...map.map((r) => r.length));
          g.setFloorGrid(sig, w, Math.max(1, map.length), floorTileGrid(map, (t) => g.tileOf(t as Texture), {
            floorTexture: floorTex,
            floorTextureVariants: floorVariants,
            floorTextures: floorTexCells,
          }));
        }
        try {
          gpuColumns = g.begin(gpuFrame);
        } catch (error) {
          gpuDisabled = true;
          gpuMode = false;
          console.warn("GPU surfaces unavailable, using the CPU renderer:", error);
        }
      }
      if (!gpuColumns && !gpuMode) {
        // fall through to the CPU rasteriser or strips (framebuffer is acquired lazily below)
      }
      if (fb && framebufferSprite) {
        fb.pixels.fill(0);
        framebufferSprite.position.set(0, 0);
        framebufferSprite.width = width;
        framebufferSprite.height = height;
        container.addChild(framebufferSprite);
        drawImageCalls += 1;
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

        const fullHeight = Math.min(height, height / perp);
        const wallBottom = (height + fullHeight) / 2; // the wall stands on the floor whatever its height
        const wallHeight = fullHeight * (hit ? wallScale(map[mapY]?.[mapX]) : 1);
        const wallTop = wallBottom - wallHeight;
        const stripeX = (index / rayCount) * width;
        const hitX = playerX + perp * rayDirX;
        const hitY = playerY + perp * rayDirY;

        if (gpuMode && gpuColumns && gpu) {
          const wallU = side === 0 ? hitY : hitX;
          packColumn(
            gpuColumns,
            rayCount,
            index,
            perp,
            wallU - Math.floor(wallU),
            gpu.tileOf(columnWallTex(mapX, mapY)),
            Math.max(0.05, Math.abs(side === 0 ? rayDirX : rayDirY)),
            hit ? wallScale(map[mapY]?.[mapX]) : 1,
          );
          continue;
        }
        if (fb) {
          const px = fb.pixels;
          const x0 = Math.floor((index * width) / rayCount);
          const x1 = Math.max(x0 + 1, Math.floor(((index + 1) * width) / rayCount));
          const stripPx = x1 - x0;
          const topI = Math.min(height, Math.max(0, Math.round(wallTop)));
          const botI = Math.min(height, Math.max(0, Math.round(wallTop + wallHeight)));
          const dirLen = Math.hypot(rayDirX, rayDirY);
          const put = (y: number, c: number, d = 0) => {
            const o = y * fb.width + x0;
            const lc = lighter ? lighter(c, d) : c;
            for (let k = 0; k < stripPx; k++) px[o + k] = lc;
          };

          // A low wall (the sea horizon) leaves floor between the horizon and its top: that floor is drawn below.
          const skyI = Math.min(topI, Math.ceil(height / 2));
          // Ceiling (indoor) or sky panorama above the wall. The sky is anchored to the horizon: its rows depend
          // on the screen row only, so walls cover it instead of squashing it differently in every column.
          if (skyI > 0 && (ceilingChain || skyChain)) {
            if (ceilingChain) {
              const cw = ceilingChain.levels[0]!.w;
              for (let y = 0; y < skyI; y++) {
                const dist = height / (height - 2 * (y + 0.5));
                const fx = playerX + dist * rayDirX;
                const fy = playerY + dist * rayDirY;
                const fp = cw * Math.max((2 * dist * dist * dirLen) / height, (dist * colWorld) / stripPx);
                put(y, sampleChain(ceilingChain, fx - Math.floor(fx), fy - Math.floor(fy), fp, true, false), dist);
              }
            } else if (skyChain) {
              const skyAngle = dir + cameraX * (FOV / 2);
              const skyU = ((skyAngle / (2 * Math.PI)) % 1 + 1) % 1;
              for (let y = 0; y < skyI; y++) {
                const skyV = Math.min(0.999, skyRow(y + 0.5, width, height, FOV));
                const sc = sampleChain(skyChain, skyU, skyV, 0, false, true);
                put(y, skyLighter ? skyLighter(sc, skyU, skyV) : sc);
              }
            }
          }

          // Wall: nearest texel up close, mip-filtered with distance. Upright (top of the wall = top of the texture).
          const wallChainTex = columnWallTex(mapX, mapY);
          const wallChain = wallChainTex ? mipChainFor(wallChainTex) : null;
          if (wallChain && botI > topI) {
            const lv = wallChain.levels[0]!;
            const wallU = side === 0 ? hitY : hitX;
            const u = wallU - Math.floor(wallU);
            const comp = Math.max(0.05, Math.abs(side === 0 ? rayDirX : rayDirY));
            const fpX = (lv.w * perp * colWorld) / comp / stripPx;
            const fpY = lv.h / Math.max(1, wallHeight);
            const fp = Math.max(fpX, fpY);
            for (let y = topI; y < botI; y++) {
              const v = Math.min(0.999, Math.max(0, (y + 0.5 - wallTop) / Math.max(wallHeight, 1)));
              put(y, sampleChain(wallChain, u, v, fp, false, false), perp);
            }
          }

          // Floor: every row is cast to the floor cell it actually shows (not the wall cell), and that cell picks
          // its own texture: per-cell floorTextures first, then hashed variants, then the single floor texture.
          // Rows between the horizon and the top of a low wall show the floor beyond it (clamped to the edge cell).
          const floorFrom = topI > Math.ceil(height / 2) ? Math.ceil(height / 2) : botI;
          if (floorFrom < height) {
            let lastTex: Texture | null = null;
            let lastChain: MipChain | null = null;
            const lastRow = map.length - 1;
            for (let y = floorFrom; y < height; y++) {
              if (y >= topI && y < botI) continue; // the wall itself
              const dist = height / (2 * (y + 0.5) - height);
              const fx = playerX + dist * rayDirX;
              const fy = playerY + dist * rayDirY;
              const cx = Math.floor(fx);
              const cy = Math.floor(fy);
              const lookRow = map[Math.min(Math.max(cy, 0), lastRow)] ?? "";
              const lookChar = lookRow[Math.min(Math.max(cx, 0), lookRow.length - 1)] ?? "";
              let tex: Texture | null = floorTexCells ? (floorTexCells[lookChar] ?? null) : null;
              if (!tex) {
                tex = floorVariants && floorVariants.length > 0 ? (floorVariants[variantIndex(cx, cy, floorVariants.length)] ?? null) : floorTex;
              }
              if (!tex) continue;
              if (tex !== lastTex) {
                lastTex = tex;
                lastChain = mipChainFor(tex);
              }
              if (!lastChain) continue;
              const fp = lastChain.levels[0]!.w * Math.max((2 * dist * dist * dirLen) / height, (dist * colWorld) / stripPx);
              put(y, sampleChain(lastChain, fx - cx, fy - cy, fp, true, false), dist);
            }
          }
          continue;
        }

        // Sky panorama above the wall horizon. Scrolls horizontally with the
        // view angle and wraps when dir passes 0 / 2π. One 1px-wide sprite per
        // column, stretched to fill the sky band.
        if (skyTex && skySize.w > 0 && skySize.h > 0 && wallTop > 0) {
          const skyAngle = dir + cameraX * (FOV / 2);
          const skyU = ((skyAngle / (2 * Math.PI)) % 1 + 1) % 1;
          const srcX = texelX(skyU, skySize.w);
          const skySprite = takeStripSprite(getStripTexture(skyTex.source, srcX, 0));
          skySprite.anchor.set(0, 0);
          skySprite.position.set(stripeX, 0);
          skySprite.width = stripeWidth;
          skySprite.height = wallTop;
          container.addChild(skySprite);
          drawImageCalls += 1;
        }

        // Ceiling texture above the wall horizon. Per-row casting mirrors the
        // floor: each ceiling row is cast to a world-space point interpolated
        // between the wall hit point (distance `perp` at the wall top) and the
        // player position (distance 1 at the screen's top edge), then the
        // ceiling texture UV comes from that point's fractional coordinates.
        // Drawn over the sky panorama, so a ceiling texture replaces the sky in
        // the ceiling area when provided.
        if (ceilingTex && ceilingSize.w > 0 && ceilingSize.h > 0 && wallTop > 0) {
          const stripHeight = 16;
          for (let screenY = 0; screenY < wallTop; screenY += stripHeight) {
            const drawHeight = Math.min(stripHeight, wallTop - screenY);
            const currentDist = height / (height - 2 * screenY);
            const weight = currentDist / perp;
            const ceilX = weight * hitX + (1.0 - weight) * playerX;
            const ceilY = weight * hitY + (1.0 - weight) * playerY;
            const srcX = texelX(ceilX - Math.floor(ceilX), ceilingSize.w);
            const srcY = texelY(ceilY - Math.floor(ceilY), ceilingSize.h);
            const ceilSprite = takeStripSprite(getStripTexture(ceilingTex.source, srcX, srcY));
            ceilSprite.anchor.set(0, 0);
            ceilSprite.position.set(stripeX, screenY);
            ceilSprite.width = stripeWidth;
            ceilSprite.height = drawHeight;
            container.addChild(ceilSprite);
            drawImageCalls += 1;
          }
        }

        // Per-cell wall texture: keyed by the map cell character, falling back
        // to the legacy single wallTexture, then to no wall sprite.
        const cellWallTex = columnWallTex(mapX, mapY);
        const cellWallSize = textureSize(cellWallTex);
        if (cellWallTex && cellWallSize.w > 0 && cellWallSize.h > 0) {
          // U: fractional offset along the wall at the hit point. V: the
          // vertical screen position within the wall, sampled as horizontal
          // strips. wallTop samples the bottom texture row,
          // wallTop+wallHeight samples the top row.
          const wallU = side === 0 ? hitY : hitX;
          const srcX = texelX(wallU - Math.floor(wallU), cellWallSize.w);
          const stripHeight = 4;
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
            const wallSprite = takeStripSprite(getStripTexture(cellWallTex.source, srcX, srcY));
            wallSprite.anchor.set(0, 0);
            wallSprite.position.set(stripeX, screenY);
            wallSprite.width = stripeWidth;
            wallSprite.height = drawHeight;
            container.addChild(wallSprite);
            drawImageCalls += 1;
          }
        }

        const floorTop = wallTop + wallHeight;

        // Per-cell floor texture keyed by the map cell character, mirroring
        // wallTextures. Takes precedence over floorTextureVariants and the
        // single `floorTexture`; falls back to them when no entry exists for
        // the cell char, so cells without a floorTextures entry keep the
        // existing floorTex + variants behavior.
        let cellFloorTex = floorTex;
        let cellFloorSize = floorSize;
        const floorTextures = options?.floorTextures ?? null;
        if (floorTextures) {
          const cellChar = map[Math.floor(hitY)]?.[Math.floor(hitX)];
          const cellFloor = floorTextures[cellChar ?? ""] ?? null;
          if (cellFloor) {
            cellFloorTex = cellFloor;
            cellFloorSize = textureSize(cellFloor);
          }
        }
        if (cellFloorTex === floorTex) {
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
          const stripHeight = 8;
          for (let screenY = floorTop; screenY < height; screenY += stripHeight) {
            const drawHeight = Math.min(stripHeight, height - screenY);
            const currentDist = height / (2 * screenY - height);
            const weight = currentDist / perp;
            const floorX = weight * hitX + (1.0 - weight) * playerX;
            const floorY = weight * hitY + (1.0 - weight) * playerY;
            const srcX = texelX(floorX - Math.floor(floorX), cellFloorSize.w);
            const srcY = texelY(floorY - Math.floor(floorY), cellFloorSize.h);
            const floorSprite = takeStripSprite(getStripTexture(cellFloorTex.source, srcX, srcY));
            floorSprite.anchor.set(0, 0);
            floorSprite.position.set(stripeX, screenY);
            floorSprite.width = stripeWidth;
            floorSprite.height = drawHeight;
            container.addChild(floorSprite);
            drawImageCalls += 1;
          }
        }
      }

      fb?.flush();
      if (gpuMode && gpuColumns && gpu) {
        container.addChild(gpu.end(gpuFrame));
        drawImageCalls += 1;
      }

      // Hand the accumulated raycaster sprite count to the sprite renderer so it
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
        // The sprite renderer builds and returns a PIXI.Container of billboards.
        // It is appended as a child so billboards render after the strip sprites,
        // mirroring the Canvas2D draw order (walls first, billboards on top,
        // zBuffer-culled so hidden billboards are skipped).
        const spriteContainer = spriteRenderer.draw(
          {
            width,
            height,
            playerX,
            playerY,
            dir,
            fov: FOV,
            time: view.time,
            sprites: allSprites,
            tint: options.light ? billboardTint(options.light) : 0xffffff,
          },
          options.atlas,
          zBuffer,
          rayCount,
          options.stats,
        );
        container.addChild(spriteContainer);
      } else if (options?.stats) {
        options.stats.visibleSprites.length = 0;
      }

      return container;
    },
  };
}
