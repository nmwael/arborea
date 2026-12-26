import type { LightState } from "../game/timeOfDay";
import { CanvasSource, Texture } from "pixi.js";

/**
 * Filtered surface sampling for the raycaster (Saltwatch reference renderer).
 *
 * The strip renderer drew every floor/sky/wall piece as a sprite showing ONE texel, so nothing was ever filtered:
 * distant surfaces point-sampled a 200 px texture and shimmered. This module keeps a mip chain per texture and
 * samples it per pixel: crisp nearest texels when a texel covers at least one pixel (pixel art stays sharp up
 * close), bilinear on the mip level matching the texel footprint when it is minified (no shimmer at distance).
 */

export interface MipLevel {
  w: number;
  h: number;
  /** RGBA, 4 bytes per texel, row-major. */
  data: Uint8ClampedArray;
}

export interface MipChain {
  levels: MipLevel[];
}

/** Halve a level with a 2x2 box filter; odd sizes clamp at the edge. Sizes round up so 200 -> 100 -> 50 -> 25 -> 13. */
function downsample(src: MipLevel): MipLevel {
  const w = Math.max(1, Math.ceil(src.w / 2));
  const h = Math.max(1, Math.ceil(src.h / 2));
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const y0 = Math.min(src.h - 1, y * 2);
    const y1 = Math.min(src.h - 1, y * 2 + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.min(src.w - 1, x * 2);
      const x1 = Math.min(src.w - 1, x * 2 + 1);
      const a = (y0 * src.w + x0) * 4;
      const b = (y0 * src.w + x1) * 4;
      const c = (y1 * src.w + x0) * 4;
      const d = (y1 * src.w + x1) * 4;
      const o = (y * w + x) * 4;
      for (let k = 0; k < 4; k++) {
        data[o + k] = (src.data[a + k]! + src.data[b + k]! + src.data[c + k]! + src.data[d + k]! + 2) >> 2;
      }
    }
  }
  return { w, h, data };
}

export function buildMipChain(data: Uint8ClampedArray, w: number, h: number): MipChain {
  const levels: MipLevel[] = [{ w, h, data }];
  while (levels[levels.length - 1]!.w > 1 || levels[levels.length - 1]!.h > 1) {
    levels.push(downsample(levels[levels.length - 1]!));
  }
  return { levels };
}

/** Mip level for a texel footprint (texels covered by one screen pixel). <= 1 means magnified: level 0, nearest. */
export function lodForFootprint(footprint: number, maxLevel: number): number {
  if (!(footprint > 1)) return 0;
  return Math.min(maxLevel, Math.max(0, Math.round(Math.log2(footprint))));
}

const wrap = (i: number, n: number) => ((i % n) + n) % n;

/**
 * Sample a chain at (u, v) in [0,1) texture space; returns a packed little-endian RGBA (R in the low byte), the
 * layout of a Uint32Array view over ImageData. `footprint` is in level-0 texels per screen pixel. `smooth` forces
 * bilinear even when magnified (sky). `wrapV` tiles vertically (floor), otherwise v clamps (walls, sky).
 */
export function sampleChain(chain: MipChain, u: number, v: number, footprint: number, wrapV: boolean, smooth: boolean): number {
  const lod = lodForFootprint(footprint, chain.levels.length - 1);
  const lv = chain.levels[lod]!;
  const { w, h, data } = lv;
  if (lod === 0 && !smooth) {
    const x = wrap(Math.floor(u * w), w);
    const y = wrapV ? wrap(Math.floor(v * h), h) : Math.min(h - 1, Math.max(0, Math.floor(v * h)));
    const i = (y * w + x) * 4;
    return (data[i]! | (data[i + 1]! << 8) | (data[i + 2]! << 16) | (255 << 24)) >>> 0;
  }
  const fx = u * w - 0.5;
  const fy = v * h - 0.5;
  const xf = Math.floor(fx);
  const yf = Math.floor(fy);
  const tx = fx - xf;
  const ty = fy - yf;
  const xa = wrap(xf, w);
  const xb = wrap(xf + 1, w);
  const ya = wrapV ? wrap(yf, h) : Math.min(h - 1, Math.max(0, yf));
  const yb = wrapV ? wrap(yf + 1, h) : Math.min(h - 1, Math.max(0, yf + 1));
  const i00 = (ya * w + xa) * 4;
  const i10 = (ya * w + xb) * 4;
  const i01 = (yb * w + xa) * 4;
  const i11 = (yb * w + xb) * 4;
  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;
  const r = data[i00]! * w00 + data[i10]! * w10 + data[i01]! * w01 + data[i11]! * w11;
  const g = data[i00 + 1]! * w00 + data[i10 + 1]! * w10 + data[i01 + 1]! * w01 + data[i11 + 1]! * w11;
  const b = data[i00 + 2]! * w00 + data[i10 + 2]! * w10 + data[i01 + 2]! * w01 + data[i11 + 2]! * w11;
  return ((r + 0.5) | 0 | (((g + 0.5) | 0) << 8) | (((b + 0.5) | 0) << 16) | (255 << 24)) >>> 0;
}

/** The sky panorama covers 360 degrees around and this much elevation; its bottom edge is the horizon. */
export const SKY_ELEVATION = Math.PI / 3;

/**
 * Row (0 top .. 1 bottom = horizon) of the sky panorama for screen row `y`. The sky is mapped by the angle above
 * the horizon, not stretched to each column's free height, so it keeps its proportions and walls simply cover it.
 */
export function skyRow(y: number, width: number, height: number, fov: number): number {
  const f = width / 2 / Math.tan(fov / 2);
  const elevation = Math.atan((height / 2 - y) / f);
  return 1 - Math.min(1, Math.max(0, elevation / SKY_ELEVATION));
}

// ---------- texture pixel access (browser only; null where no 2D canvas exists, e.g. unit tests) ----------

const chainCache = new WeakMap<object, MipChain | null>();

type DrawableSource = CanvasImageSource & { width: number; height: number };

function makeCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas | null {
  try {
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    if (typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    }
  } catch {
    /* fall through */
  }
  return null;
}

/** Mip chain for a Pixi texture's full source image, cached per source. Null if the pixels cannot be read. */
export function mipChainFor(tex: Texture | null | undefined): MipChain | null {
  const source = tex?.source;
  if (!source) return null;
  if (chainCache.has(source)) return chainCache.get(source) ?? null;
  let chain: MipChain | null = null;
  try {
    const res = source.resource as DrawableSource | undefined;
    const w = source.width;
    const h = source.height;
    if (res && w > 0 && h > 0) {
      const canvas = makeCanvas(w, h);
      const ctx = canvas?.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null | undefined;
      if (ctx && typeof ctx.getImageData === "function") {
        ctx.drawImage(res, 0, 0, w, h);
        const img = ctx.getImageData(0, 0, w, h);
        if (img?.data?.length === w * h * 4) chain = buildMipChain(img.data, w, h);
      }
    }
  } catch {
    chain = null;
  }
  chainCache.set(source, chain);
  return chain;
}

// ---------- the framebuffer the raycaster draws into ----------

export interface Framebuffer {
  width: number;
  height: number;
  pixels: Uint32Array;
  texture: Texture;
  /** Upload the pixels drawn this frame. */
  flush(): void;
}

export function createFramebuffer(width: number, height: number): Framebuffer | null {
  const canvas = makeCanvas(width, height);
  const ctx = canvas?.getContext("2d") as CanvasRenderingContext2D | null | undefined;
  if (!canvas || !ctx || typeof ctx.putImageData !== "function" || typeof ctx.createImageData !== "function") return null;
  try {
    const image = ctx.createImageData(width, height);
    const pixels = new Uint32Array(image.data.buffer);
    const source = new CanvasSource({ resource: canvas as HTMLCanvasElement, scaleMode: "nearest" });
    const texture = new Texture({ source });
    return {
      width,
      height,
      pixels,
      texture,
      flush() {
        ctx.putImageData(image, 0, 0);
        source.update();
      },
    };
  } catch {
    return null;
  }
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * CPU twin of the shader's `lit()`: tint and brightness, then a fade to the fog colour with distance. Operates on a
 * packed little-endian RGBA pixel (the framebuffer format) and keeps its alpha.
 */
export function makeLighter(light: LightState, maxDist: number): (pixel: number, distance: number) => number {
  const k = [light.tint[0] * light.brightness, light.tint[1] * light.brightness, light.tint[2] * light.brightness];
  const fog = [light.fog[0] * 255, light.fog[1] * 255, light.fog[2] * 255];
  return (pixel, distance) => {
    const f = 0.8 * smoothstep(3, maxDist, distance);
    const r = (pixel & 255) * k[0]!;
    const g = ((pixel >>> 8) & 255) * k[1]!;
    const b = ((pixel >>> 16) & 255) * k[2]!;
    const R = Math.min(255, r + (fog[0]! - r) * f);
    const G = Math.min(255, g + (fog[1]! - g) * f);
    const B = Math.min(255, b + (fog[2]! - b) * f);
    return ((pixel & 0xff000000) | (Math.round(B) << 16) | (Math.round(G) << 8) | Math.round(R)) >>> 0;
  };
}

/** CPU twin of the shader's sky light: sky tint, a fade to the fog colour towards the horizon, and night stars. */
export function makeSkyLighter(light: LightState): (pixel: number, u: number, v: number) => number {
  return (pixel, u, v) => {
    const f = 0.6 * smoothstep(0.6, 1, v);
    let r = (pixel & 255) * light.skyTint[0]!;
    let g = ((pixel >>> 8) & 255) * light.skyTint[1]!;
    let b = ((pixel >>> 16) & 255) * light.skyTint[2]!;
    r += (light.fog[0]! * 255 - r) * f;
    g += (light.fog[1]! * 255 - g) * f;
    b += (light.fog[2]! * 255 - b) * f;
    if (light.stars > 0.01) {
      const sx = u * 900;
      const sy = (1 - v) * 150;
      const cx = Math.floor(sx);
      const cy = Math.floor(sy);
      const h = (Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453) % 1;
      const hh = h < 0 ? h + 1 : h;
      if (hh > 0.985 && Math.hypot(sx - cx - 0.5, sy - cy - 0.5) < 0.3) {
        const s = (0.6 + 0.4 * hh) * light.stars * (1 - v * 0.85) * 255;
        r += s;
        g += s;
        b += s;
      }
    }
    return ((pixel & 0xff000000) | (Math.round(Math.min(255, b)) << 16) | (Math.round(Math.min(255, g)) << 8) | Math.round(Math.min(255, r))) >>> 0;
  };
}
