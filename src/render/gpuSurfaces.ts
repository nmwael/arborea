import { BufferImageSource, CanvasSource, Geometry, GlProgram, Mesh, Shader, Texture, UniformGroup } from "pixi.js";

import type { LightState } from "../game/timeOfDay";
import { mipChainFor, SKY_ELEVATION } from "./surfaces";

/**
 * GPU surfaces for the raycaster: floor, ceiling, sky and walls are shaded per pixel in a fragment shader that
 * samples ONE mipmapped atlas with hardware trilinear filtering (the idiomatic PixiJS route: a `Mesh` with a custom
 * `Shader`). The CPU still casts the rays (a few hundred, for the z-buffer and billboards) and uploads one row of
 * per-column wall data plus a map of floor tiles. Falls back to the CPU rasteriser in surfaces.ts when WebGL2 is
 * unavailable (canvas renderer, unit tests).
 *
 * Atlas tiles carry a 16 px gutter holding the tile's own wrapped content, so repeating a tile with `fract()` and
 * explicit gradients (textureGrad) has no seams and no bleeding into neighbours up to mip level 5; beyond that the
 * shader blends to the tile's average colour.
 */

export const MAX_TILES = 48;
export const GUTTER = 16;

export interface TileRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasLayout {
  cell: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
  tiles: TileRect[];
}

/** Grid layout for tiles of the given sizes; each tile sits in a cell with a gutter all round. Pure. */
export function layoutAtlas(sizes: readonly { w: number; h: number }[], gutter: number = GUTTER): AtlasLayout {
  const tmax = sizes.reduce((m, s) => Math.max(m, s.w, s.h), 1);
  const cell = tmax + 2 * gutter;
  const cols = Math.max(1, Math.ceil(Math.sqrt(sizes.length)));
  const rows = Math.max(1, Math.ceil(sizes.length / cols));
  const tiles = sizes.map((s, i) => ({ x: (i % cols) * cell + gutter, y: Math.floor(i / cols) * cell + gutter, w: s.w, h: s.h }));
  return { cell, cols, rows, width: cols * cell, height: rows * cell, tiles };
}

export const MAX_DIST = 20;

/**
 * Per-column wall data lives in an RGBA8 texture (rayCount x 3), not a float texture: that works on every WebGL2
 * driver. Alpha is always 255 so no upload path can premultiply the data. Row 0 = perp distance (16 bit over
 * 0..MAX_DIST) in R,G. Row 1 = wall u (16 bit over 0..1) in R,G. Row 2 = wall tile + 1 in R (0 = no wall texture),
 * |ray component on the wall normal| / 2 in G.
 */
export const COLUMN_ROWS = 3;

/** `scale` is the wall height relative to a normal wall (0 to ~3.9, 1/64 steps). */
export function packColumn(buf: Uint8Array, rayCount: number, index: number, perp: number, u: number, tile: number, comp: number, scale = 1): void {
  const p = Math.round(Math.min(1, Math.max(0, perp / MAX_DIST)) * 65535);
  const w = Math.round(Math.min(1, Math.max(0, u)) * 65535);
  const r0 = index * 4;
  const r1 = (rayCount + index) * 4;
  const r2 = (2 * rayCount + index) * 4;
  buf[r0] = p >> 8;
  buf[r0 + 1] = p & 255;
  buf[r0 + 3] = 255;
  buf[r1] = w >> 8;
  buf[r1 + 1] = w & 255;
  buf[r1 + 2] = Math.round(Math.min(3.98, Math.max(0, scale)) * 64);
  buf[r1 + 3] = 255;
  buf[r2] = tile + 1;
  buf[r2 + 1] = Math.round(Math.min(1, Math.max(0, comp / 2)) * 255);
  buf[r2 + 3] = 255;
}

export function unpackColumn(buf: Uint8Array, rayCount: number, index: number): { perp: number; u: number; tile: number; comp: number; scale: number } {
  const r0 = index * 4;
  const r1 = (rayCount + index) * 4;
  const r2 = (2 * rayCount + index) * 4;
  return {
    perp: (((buf[r0]! << 8) | buf[r0 + 1]!) / 65535) * MAX_DIST,
    u: ((buf[r1]! << 8) | buf[r1 + 1]!) / 65535,
    tile: buf[r2]! - 1,
    comp: (buf[r2 + 1]! / 255) * 2,
    scale: buf[r1 + 2]! / 64,
  };
}

/** Floor tile index per map cell (-1 = none), mirroring the CPU rules: per-cell table, then hashed variants, then the single floor. Pure. */
export function floorTileGrid(
  map: readonly string[],
  tileOf: (tex: unknown) => number,
  opts: {
    floorTexture?: unknown;
    floorTextureVariants?: readonly unknown[] | null;
    floorTextures?: Record<string, unknown> | null;
  },
): Int16Array {
  const h = map.length;
  const w = map.reduce((m, r) => Math.max(m, r.length), 0);
  const out = new Int16Array(Math.max(1, w) * Math.max(1, h)).fill(-1);
  const variants = opts.floorTextureVariants && opts.floorTextureVariants.length > 0 ? opts.floorTextureVariants : null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = map[y]?.[x] ?? "";
      let tex: unknown = opts.floorTextures?.[ch] ?? null;
      if (!tex) tex = variants ? variants[(((x * 31 + y * 17) % variants.length) + variants.length) % variants.length] : (opts.floorTexture ?? null);
      out[y * w + x] = tex ? tileOf(tex) : -1;
    }
  }
  return out;
}

const VERTEX = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vUV;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUV;
out vec4 finalColor;

uniform sampler2D uAtlas;
uniform sampler2D uCols;   // RGBA8, rayCount x 3: see packColumn
uniform sampler2D uCells;  // RGBA8, map size: R = floor tile + 1 (0 = none)
uniform vec4 uTiles[${MAX_TILES}];  // tile origin and size, normalised to the atlas
uniform vec4 uAvg[${MAX_TILES}];    // tile average colour
uniform vec2 uSize;        // view size in px
uniform vec2 uAtlasSize;
uniform vec2 uPos;
uniform vec2 uDir;
uniform vec2 uPlane;
uniform vec2 uMapSize;
uniform float uRayCount;
uniform sampler2D uSky;
uniform float uHasSky;
uniform float uCeilTile;
uniform float uFov;
uniform float uMaxDist;
uniform vec4 uLight;    // x brightness, y stars, z light enabled (0 = unmodified art)
uniform vec3 uTint;
uniform vec3 uFog;
uniform vec3 uSkyTint;

const float TAU = 6.283185307179586;
const float SKY_ELEV = ${SKY_ELEVATION};

vec4 sampleTile(int id, vec2 uv, vec2 gx, vec2 gy, bool wrapV, bool smoothMag) {
  vec4 r = uTiles[id];
  vec2 tsz = r.zw * uAtlasSize;
  float lx = length(gx * tsz);
  float ly = length(gy * tsz);
  float fp = max(lx, ly); // texels covered by one screen pixel along the longer axis
  // Anisotropic: on a floor at a grazing angle the footprint is a long thin strip. One isotropic lookup at the long
  // axis blurs everything, so take up to 8 taps along it and filter each at the (much sharper) short-axis level.
  bool xMajor = lx >= ly;
  vec2 major = xMajor ? gx : gy;
  vec2 minor = xMajor ? gy : gx;
  float n = clamp(ceil(fp / max(min(lx, ly), 1.0)), 1.0, 8.0);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) >= n) break;
    vec2 p = uv + major * ((float(i) + 0.5) / n - 0.5);
    float fpi = max(fp / n, min(lx, ly));
    vec2 f = vec2(fract(p.x), wrapV ? fract(p.y) : clamp(p.y, 0.0, 0.9999));
    vec2 snapped = (floor(f * tsz) + 0.5) / tsz;
    vec2 g = mix(snapped, f, smoothMag ? 1.0 : smoothstep(0.75, 1.5, fpi)); // crisp texels while magnified
    sum += textureGrad(uAtlas, r.xy + g * r.zw, (major / n) * r.zw, minor * r.zw).rgb;
  }
  vec3 c = sum / n;
  float far = smoothstep(5.0, 7.0, log2(max(fp, 1.0)));
  return vec4(mix(c, uAvg[id].rgb, far), 1.0);
}

// Time-of-day light: tint and brightness, then fade to the fog colour with distance (the horizon colour).
vec4 lit(vec4 c, float d) {
  vec3 l = c.rgb * uTint * uLight.x;
  return vec4(mix(l, uFog, uLight.z * 0.8 * smoothstep(3.0, uMaxDist, d)), c.a);
}

vec3 stars(float u, float v) {
  vec2 sc = vec2(u * 900.0, (1.0 - v) * 150.0);
  vec2 cell = floor(sc);
  float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  float s = step(0.985, h) * (1.0 - smoothstep(0.1, 0.3, length(fract(sc) - 0.5)));
  return vec3(s * (0.6 + 0.4 * h)) * uLight.y * (1.0 - v * 0.85);
}

void main() {
  float px = vUV.x * uSize.x;
  float py = vUV.y * uSize.y;
  float x = px;
  float y = py;
  int col = int(clamp(floor(x / uSize.x * uRayCount), 0.0, uRayCount - 1.0));
  vec4 ca = floor(texelFetch(uCols, ivec2(col, 0), 0) * 255.0 + 0.5);
  vec4 cb = floor(texelFetch(uCols, ivec2(col, 1), 0) * 255.0 + 0.5);
  vec4 cc = floor(texelFetch(uCols, ivec2(col, 2), 0) * 255.0 + 0.5);
  float perp = max((ca.r * 256.0 + ca.g) / 65535.0 * uMaxDist, 0.01);
  float wallU = (cb.r * 256.0 + cb.g) / 65535.0;
  float wallTile = cc.r - 1.0;
  float wallComp = cc.g / 255.0 * 2.0;
  float wallScale = cb.b / 64.0;
  float wallH0 = min(uSize.y, uSize.y / perp);
  float bot = (uSize.y + wallH0) * 0.5;        // the wall always stands on the floor
  float wallH = wallH0 * wallScale;
  float top = bot - wallH;
  float camX = 2.0 * x / uSize.x - 1.0;
  vec2 rayDir = uDir + uPlane * camX;
  float halfH = uSize.y * 0.5;

  if (y < top && y < halfH + 0.5) {
    if (uCeilTile >= 0.0) {
      float dist = uSize.y / (uSize.y - 2.0 * y);
      vec2 fl = uPos + dist * rayDir;
      vec2 gx = dist * uPlane * (2.0 / uSize.x);
      vec2 gy = rayDir * (2.0 * dist * dist / uSize.y);
      finalColor = lit(sampleTile(int(uCeilTile), fl, gx, gy, true, false), dist);
    } else if (uHasSky > 0.5) {
      float f = (uSize.x * 0.5) / tan(uFov * 0.5);
      float e = (halfH - y) / f;
      float u = atan(rayDir.y, rayDir.x) / TAU;
      float v = 1.0 - clamp(atan(e) / SKY_ELEV, 0.0, 1.0);
      vec2 gx = vec2(uFov / TAU / uSize.x, 0.0);
      vec2 gy = vec2(0.0, (1.0 / f) / (1.0 + e * e) / SKY_ELEV);
      vec3 sky = textureGrad(uSky, vec2(u, v), gx, gy).rgb * uSkyTint;
      sky = mix(sky, uFog, uLight.z * 0.6 * smoothstep(0.6, 1.0, v)) + stars(u, v);
      finalColor = vec4(sky, 1.0);
    } else {
      finalColor = vec4(0.0);
    }
  } else if (y >= top && y < bot) {
    if (wallTile < 0.0) {
      finalColor = vec4(0.0);
    } else {
      vec2 gx = vec2(perp * (2.0 / uSize.x) * length(uPlane) / max(wallComp, 0.05), 0.0);
      vec2 gy = vec2(0.0, 1.0 / max(wallH, 1.0));
      finalColor = lit(sampleTile(int(wallTile), vec2(wallU, (y - top) / max(wallH, 1.0)), gx, gy, false, false), perp);
    }
  } else {
    float dist = uSize.y / (2.0 * y - uSize.y);
    vec2 fl = uPos + dist * rayDir;
    ivec2 cell = ivec2(clamp(floor(fl), vec2(0.0), uMapSize - 1.0));
    float tile = floor(texelFetch(uCells, cell, 0).r * 255.0 + 0.5) - 1.0;
    if (tile < 0.0) {
      finalColor = vec4(0.0);
    } else {
      vec2 gx = dist * uPlane * (2.0 / uSize.x);
      vec2 gy = rayDir * (2.0 * dist * dist / uSize.y);
      finalColor = lit(sampleTile(int(tile), fl, gx, gy, true, false), dist);
    }
  }
}`;

let webgl2Probe: boolean | null = null;
/** True when a WebGL2 context can be created (never in happy-dom). Cached. `?gpu=0` forces it off. */
export function gpuSurfacesAvailable(): boolean {
  if (webgl2Probe !== null) return webgl2Probe;
  try {
    const off = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("gpu") === "0";
    if (off || typeof document === "undefined") return (webgl2Probe = false);
    const canvas = document.createElement("canvas");
    webgl2Probe = Boolean(canvas.getContext("webgl2"));
  } catch {
    webgl2Probe = false;
  }
  return webgl2Probe;
}

export interface GpuFrame {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  dirX: number;
  dirY: number;
  planeX: number;
  planeY: number;
  fov: number;
  rayCount: number;
  ceilTile: number;
  hasSky: boolean;
  /** Time-of-day light; omitted = the unmodified art. */
  light?: LightState | null;
}

export interface GpuSurfaces {
  /** Build or reuse the atlas for these textures; false if their pixels cannot be read. */
  prepare(textures: readonly Texture[]): boolean;
  /** The sky panorama gets its own mipmapped, horizontally repeating sampler (it is wider than any atlas tile). */
  setSky(tex: Texture | null | undefined): void;
  tileOf(tex: Texture | null | undefined): number;
  /** Increments whenever the atlas is rebuilt (tile indices change). */
  generation(): number;
  /** Floor tile grid for the map (cached by the caller's key). */
  setFloorGrid(key: unknown, mapW: number, mapH: number, grid: Int16Array): void;
  /** Start a frame: make sure GPU resources match the view; returns the column buffer to fill with packColumn. */
  begin(frame: GpuFrame): Uint8Array;
  /** Finish the frame: upload the column data and uniforms; returns the mesh to add to the stage. */
  end(frame: GpuFrame): Mesh<Geometry, Shader>;
}

export function createGpuSurfaces(): GpuSurfaces {
  let texKey: readonly Texture[] = [];
  let gen = 0;
  let tileIndex = new Map<Texture, number>();
  let atlasSource: CanvasSource | null = null;
  let layout: AtlasLayout | null = null;
  let tilesU: Float32Array<ArrayBuffer> = new Float32Array(MAX_TILES * 4);
  let avgU: Float32Array<ArrayBuffer> = new Float32Array(MAX_TILES * 4);

  let colData: Uint8Array<ArrayBuffer> = new Uint8Array(8);
  let colSource: BufferImageSource | null = null;
  let cellData: Uint8Array<ArrayBuffer> = new Uint8Array(4);
  let cellSource: BufferImageSource | null = null;
  let cellKey: unknown = null;
  let mapW = 1;
  let mapH = 1;

  let skySource: CanvasSource | null = null;
  let skyFor: Texture | null = null;
  let skyStamp = 0;
  let uniforms: UniformGroup | null = null;
  let mesh: Mesh<Geometry, Shader> | null = null;
  let meshStamp = "";

  function sameTextures(a: readonly Texture[], b: readonly Texture[]): boolean {
    return a.length === b.length && a.every((t, i) => t === b[i]);
  }

  function buildAtlas(textures: readonly Texture[]): boolean {
    const unique = [...new Set(textures)].slice(0, MAX_TILES);
    const chains = unique.map((t) => mipChainFor(t));
    if (chains.some((c) => !c)) return false;
    const lay = layoutAtlas(unique.map((t) => ({ w: t.source.width, h: t.source.height })));
    const canvas = document.createElement("canvas");
    canvas.width = lay.width;
    canvas.height = lay.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    unique.forEach((t, i) => {
      const r = lay.tiles[i]!;
      const cx = r.x - GUTTER;
      const cy = r.y - GUTTER;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx, cy, lay.cell, lay.cell);
      ctx.clip();
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) ctx.drawImage(t.source.resource as CanvasImageSource, r.x + k * r.w, r.y + j * r.h, r.w, r.h);
      ctx.restore();
    });
    atlasSource?.destroy();
    atlasSource = new CanvasSource({
      resource: canvas,
      autoGenerateMipmaps: true,
      minFilter: "linear",
      magFilter: "linear",
      mipmapFilter: "linear",
      addressMode: "clamp-to-edge",
    });
    layout = lay;
    tileIndex = new Map(unique.map((t, i) => [t, i]));
    tilesU = new Float32Array(MAX_TILES * 4);
    avgU = new Float32Array(MAX_TILES * 4);
    unique.forEach((_t, i) => {
      const r = lay.tiles[i]!;
      tilesU.set([r.x / lay.width, r.y / lay.height, r.w / lay.width, r.h / lay.height], i * 4);
      const top = chains[i]!.levels[chains[i]!.levels.length - 1]!.data;
      avgU.set([top[0]! / 255, top[1]! / 255, top[2]! / 255, 1], i * 4);
    });
    texKey = textures.slice();
    gen += 1;
    meshStamp = "";
    return true;
  }

  let dummy: CanvasSource | null = null;
  function dummySky(): CanvasSource {
    if (!dummy) {
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 1;
      dummy = new CanvasSource({ resource: c });
    }
    return dummy;
  }

  function buildSky(tex: Texture): boolean {
    const w = tex.source.width;
    const h = tex.source.height;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.drawImage(tex.source.resource as CanvasImageSource, 0, 0, w, h);
    skySource?.destroy();
    skySource = new CanvasSource({
      resource: canvas,
      autoGenerateMipmaps: true,
      minFilter: "linear",
      magFilter: "linear",
      mipmapFilter: "linear",
      addressModeU: "repeat",
      addressModeV: "clamp-to-edge",
    });
    return true;
  }

  function byteSource(data: Uint8Array, w: number, h: number): BufferImageSource {
    return new BufferImageSource({ resource: data, width: w, height: h, format: "rgba8unorm", scaleMode: "nearest", autoGenerateMipmaps: false, alphaMode: "no-premultiply-alpha" });
  }

  function packGrid(grid: Int16Array): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(grid.length * 4);
    for (let i = 0; i < grid.length; i++) {
      out[i * 4] = grid[i]! + 1;
      out[i * 4 + 3] = 255;
    }
    return out;
  }

  function ensureMesh(frame: GpuFrame): Mesh<Geometry, Shader> {
    const stamp = `${frame.width}x${frame.height}|${frame.rayCount}|${mapW}x${mapH}|${skyStamp}`;
    if (mesh && stamp === meshStamp) return mesh;
    colData = new Uint8Array(frame.rayCount * 4 * COLUMN_ROWS);
    colSource?.destroy();
    colSource = byteSource(colData, frame.rayCount, COLUMN_ROWS);
    cellSource?.destroy();
    cellSource = byteSource(cellData, mapW, mapH);
    uniforms = new UniformGroup({
      uTiles: { value: tilesU, type: "vec4<f32>", size: MAX_TILES },
      uAvg: { value: avgU, type: "vec4<f32>", size: MAX_TILES },
      uSize: { value: new Float32Array([frame.width, frame.height]), type: "vec2<f32>" },
      uAtlasSize: { value: new Float32Array([layout!.width, layout!.height]), type: "vec2<f32>" },
      uPos: { value: new Float32Array(2), type: "vec2<f32>" },
      uDir: { value: new Float32Array(2), type: "vec2<f32>" },
      uPlane: { value: new Float32Array(2), type: "vec2<f32>" },
      uMapSize: { value: new Float32Array([mapW, mapH]), type: "vec2<f32>" },
      uRayCount: { value: frame.rayCount, type: "f32" },
      uHasSky: { value: 0, type: "f32" },
      uCeilTile: { value: -1, type: "f32" },
      uFov: { value: frame.fov, type: "f32" },
      uMaxDist: { value: MAX_DIST, type: "f32" },
      uLight: { value: new Float32Array([1, 0, 0, 0]), type: "vec4<f32>" },
      uTint: { value: new Float32Array([1, 1, 1]), type: "vec3<f32>" },
      uFog: { value: new Float32Array([1, 1, 1]), type: "vec3<f32>" },
      uSkyTint: { value: new Float32Array([1, 1, 1]), type: "vec3<f32>" },
    });
    const shader = new Shader({
      glProgram: GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: "arborea-surfaces" }),
      resources: { uAtlas: atlasSource!, uSky: skySource ?? dummySky(), uCols: colSource, uCells: cellSource, surfaceUniforms: uniforms },
    });
    const w = frame.width;
    const h = frame.height;
    const geometry = new Geometry({
      attributes: {
        aPosition: new Float32Array([0, 0, w, 0, w, h, 0, h]),
        aUV: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
    mesh?.destroy();
    mesh = new Mesh({ geometry, shader });
    meshStamp = stamp;
    return mesh;
  }

  return {
    prepare(textures) {
      if (atlasSource && sameTextures(texKey, textures)) return true;
      return buildAtlas(textures);
    },
    generation: () => gen,
    setSky(tex) {
      if (tex === skyFor && (tex ? skySource : true)) return;
      skyFor = tex ?? null;
      if (tex && !buildSky(tex)) {
        skySource = null;
        skyFor = null;
      } else if (!tex) {
        skySource?.destroy();
        skySource = null;
      }
      skyStamp += 1;
    },
    tileOf(tex) {
      return tex ? (tileIndex.get(tex) ?? -1) : -1;
    },
    setFloorGrid(key, w, h, grid) {
      if (key === cellKey && w === mapW && h === mapH) return;
      cellKey = key;
      if (cellSource && cellSource.width === w && cellSource.height === h && meshStamp) {
        cellData.set(packGrid(grid)); // same size: upload in place
        cellSource.update();
        return;
      }
      mapW = w;
      mapH = h;
      cellData = packGrid(grid);
      meshStamp = "";
    },
    begin(frame) {
      ensureMesh(frame);
      return colData;
    },
    end(frame) {
      colSource!.update();
      const u = uniforms!.uniforms as Record<string, Float32Array | number>;
      (u.uPos as Float32Array).set([frame.playerX, frame.playerY]);
      (u.uDir as Float32Array).set([frame.dirX, frame.dirY]);
      (u.uPlane as Float32Array).set([frame.planeX, frame.planeY]);
      u.uHasSky = frame.hasSky && skySource ? 1 : 0;
      u.uCeilTile = frame.ceilTile;
      const L = frame.light;
      (u.uLight as Float32Array).set(L ? [L.brightness, L.stars, 1, 0] : [1, 0, 0, 0]);
      (u.uTint as Float32Array).set(L ? L.tint : [1, 1, 1]);
      (u.uFog as Float32Array).set(L ? L.fog : [1, 1, 1]);
      (u.uSkyTint as Float32Array).set(L ? L.skyTint : [1, 1, 1]);
      uniforms!.update();
      return mesh!;
    },
  };
}
