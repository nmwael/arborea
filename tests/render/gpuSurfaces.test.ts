import { beforeEach, describe, expect, it, vi } from "vitest";

// Replace the GL-facing pieces of pixi.js and the pixel reader with recorders; the atlas layout, tile bookkeeping,
// caching and uniform updates in gpuSurfaces.ts run for real. The shader itself is exercised by the BDD suite.
const h = vi.hoisted(() => ({
  readable: true,
  created: [] as string[],
  uniformSets: [] as Record<string, unknown>[],
}));

vi.mock("pixi.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("pixi.js")>();
  class Recorder {
    constructor(public options: Record<string, unknown> = {}) {
      h.created.push(this.constructor.name);
    }
    destroy() {}
  }
  class CanvasSource extends Recorder {}
  class BufferImageSource extends Recorder {
    resource: Uint8Array;
    width: number;
    height: number;
    updates = 0;
    constructor(o: { resource: Uint8Array; width: number; height: number }) {
      super(o);
      this.resource = o.resource;
      this.width = o.width;
      this.height = o.height;
    }
    update() {
      this.updates += 1;
    }
  }
  class UniformGroup extends Recorder {
    uniforms: Record<string, unknown> = {};
    constructor(def: Record<string, { value: unknown }>) {
      super(def);
      for (const [k, v] of Object.entries(def)) this.uniforms[k] = v.value;
      h.uniformSets.push(this.uniforms);
    }
    update() {}
  }
  class Shader extends Recorder {}
  class Geometry extends Recorder {}
  class Mesh extends Recorder {}
  return { ...actual, CanvasSource, BufferImageSource, UniformGroup, Shader, Geometry, Mesh, GlProgram: { from: () => ({}) } };
});

vi.mock("../../src/render/surfaces", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/render/surfaces")>();
  return {
    ...actual,
    mipChainFor: (tex: { avg?: number } | null) =>
      h.readable && tex ? actual.buildMipChain(new Uint8ClampedArray(4 * 4 * 4).fill(tex.avg ?? 100), 4, 4) : null,
  };
});

import {
  COLUMN_ROWS,
  GUTTER,
  MAX_DIST,
  createGpuSurfaces,
  floorTileGrid,
  gpuSurfacesAvailable,
  layoutAtlas,
  packColumn,
  unpackColumn,
  type GpuFrame,
} from "../../src/render/gpuSurfaces";
import type { Texture } from "pixi.js";

const tex = (w: number, hgt: number, avg = 100) => ({ source: { width: w, height: hgt, resource: {} }, avg }) as unknown as Texture;

const frame: GpuFrame = {
  width: 200, height: 120, playerX: 1.5, playerY: 2.5, dirX: 1, dirY: 0, planeX: 0, planeY: 0.57, fov: 1.05, rayCount: 100, hasSky: true, ceilTile: -1,
};

beforeEach(() => {
  h.readable = true;
  h.created.length = 0;
  h.uniformSets.length = 0;
  const ctx = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, drawImage() {} };
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) =>
    tag === "canvas" ? ({ width: 0, height: 0, getContext: (kind: string) => (kind === "2d" ? ctx : null) } as unknown as HTMLCanvasElement) : document.createElementNS("http://www.w3.org/1999/xhtml", tag)) as typeof document.createElement);
});

describe("layoutAtlas", () => {
  it("puts every tile in its own gutter-padded cell", () => {
    const lay = layoutAtlas([{ w: 200, h: 200 }, { w: 200, h: 200 }, { w: 100, h: 50 }]);
    expect(lay.cell).toBe(200 + 2 * GUTTER);
    expect(lay.cols).toBe(2);
    expect(lay.rows).toBe(2);
    expect(lay.width).toBe(2 * lay.cell);
    expect(lay.tiles[0]).toEqual({ x: GUTTER, y: GUTTER, w: 200, h: 200 });
    expect(lay.tiles[1]!.x).toBe(lay.cell + GUTTER);
    expect(lay.tiles[2]!.y).toBe(lay.cell + GUTTER);
  });
  it("handles an empty list", () => {
    expect(layoutAtlas([]).tiles).toEqual([]);
  });
});

describe("column packing", () => {
  it("round-trips distance, u, tile and component, with alpha always 255", () => {
    const buf = new Uint8Array(100 * 4 * COLUMN_ROWS);
    packColumn(buf, 100, 7, 3.25, 0.625, 5, 0.8);
    const c = unpackColumn(buf, 100, 7);
    expect(c.perp).toBeCloseTo(3.25, 3);
    expect(c.u).toBeCloseTo(0.625, 4);
    expect(c.tile).toBe(5);
    expect(c.comp).toBeCloseTo(0.8, 2);
    for (let row = 0; row < COLUMN_ROWS; row++) expect(buf[(row * 100 + 7) * 4 + 3]).toBe(255);
  });
  it("round-trips the wall height scale (default 1, low walls and tall walls)", () => {
    const buf = new Uint8Array(4 * 4 * COLUMN_ROWS);
    packColumn(buf, 4, 0, 2, 0, 0, 1);
    expect(unpackColumn(buf, 4, 0).scale).toBe(1);
    packColumn(buf, 4, 1, 2, 0, 0, 1, 0.03);
    expect(unpackColumn(buf, 4, 1).scale).toBeCloseTo(0.03, 1);
    packColumn(buf, 4, 2, 2, 0, 0, 1, 2.5);
    expect(unpackColumn(buf, 4, 2).scale).toBeCloseTo(2.5, 2);
  });
  it("clamps out-of-range values and encodes 'no wall texture' as tile -1", () => {
    const buf = new Uint8Array(4 * 4 * COLUMN_ROWS);
    packColumn(buf, 4, 0, 99, 2, -1, 9);
    const c = unpackColumn(buf, 4, 0);
    expect(c.perp).toBeCloseTo(MAX_DIST, 3);
    expect(c.u).toBe(1);
    expect(c.tile).toBe(-1);
    expect(c.comp).toBeCloseTo(2, 2);
  });
});

describe("floorTileGrid", () => {
  const A = { id: "a" };
  const B = { id: "b" };
  const id = (t: unknown) => (t === A ? 0 : t === B ? 1 : 2);
  const map = ["111", "102", "111"];
  it("uses the single floor texture when nothing else applies", () => {
    expect([...floorTileGrid(map, id, { floorTexture: A })]).toEqual(new Array(9).fill(0));
  });
  it("prefers the per-cell table, then hashed variants", () => {
    const cells = floorTileGrid(map, id, { floorTexture: A, floorTextures: { "2": B } });
    expect(cells[1 * 3 + 2]).toBe(1);
    expect(cells[1 * 3 + 1]).toBe(0);
    const v = floorTileGrid(map, id, { floorTextureVariants: [A, B] });
    expect(new Set(v)).toEqual(new Set([0, 1]));
  });
  it("marks cells with no texture as -1 and tolerates ragged rows", () => {
    const g = floorTileGrid(["11", "1"], id, {});
    expect(g.length).toBe(4);
    expect(new Set(g)).toEqual(new Set([-1]));
  });
});

describe("gpuSurfacesAvailable", () => {
  it("is false without WebGL2 (happy-dom) and stays cached", () => {
    expect(gpuSurfacesAvailable()).toBe(false);
    expect(gpuSurfacesAvailable()).toBe(false);
  });
});

describe("createGpuSurfaces", () => {
  const wall = tex(200, 200, 90);
  const floor = tex(200, 200, 140);
  const sky = tex(200, 200, 60);

  it("refuses when texture pixels cannot be read", () => {
    h.readable = false;
    expect(createGpuSurfaces().prepare([wall])).toBe(false);
  });

  it("builds one atlas, indexes tiles, and only rebuilds when the texture set changes", () => {
    const g = createGpuSurfaces();
    expect(g.prepare([wall, floor, sky])).toBe(true);
    expect([g.tileOf(wall), g.tileOf(floor), g.tileOf(sky), g.tileOf(null), g.tileOf(tex(8, 8))]).toEqual([0, 1, 2, -1, -1]);
    const gen = g.generation();
    expect(g.prepare([wall, floor, sky])).toBe(true);
    expect(g.generation()).toBe(gen);
    expect(g.prepare([wall, floor])).toBe(true);
    expect(g.generation()).toBe(gen + 1);
  });

  it("deduplicates textures into tiles", () => {
    const g = createGpuSurfaces();
    g.prepare([wall, wall, floor]);
    expect(g.tileOf(floor)).toBe(1);
  });

  it("sizes the column buffer to the view and sets uniforms each frame", () => {
    const g = createGpuSurfaces();
    g.prepare([wall, floor, sky]);
    g.setFloorGrid("k", 5, 5, new Int16Array(25).fill(1));
    const cols = g.begin(frame);
    expect(cols.length).toBe(frame.rayCount * 4 * COLUMN_ROWS);
    g.setSky(sky);
    const mesh = g.end({ ...frame, playerX: 2, playerY: 3, ceilTile: 1 });
    expect(mesh).toBeTruthy();
    const u = h.uniformSets[h.uniformSets.length - 1] as { uPos: Float32Array; uHasSky: number; uCeilTile: number; uMapSize: Float32Array };
    expect([...u.uPos]).toEqual([2, 3]);
    expect(u.uHasSky).toBe(1);
    expect(u.uCeilTile).toBe(1);
    expect([...u.uMapSize]).toEqual([5, 5]);
  });

  it("reuses the mesh for an unchanged view and rebuilds it on resize or a new map size", () => {
    const g = createGpuSurfaces();
    g.prepare([wall, floor]);
    g.setFloorGrid("k", 4, 4, new Int16Array(16));
    g.begin(frame);
    const before = h.uniformSets.length;
    g.begin(frame);
    expect(h.uniformSets.length).toBe(before);
    g.begin({ ...frame, width: 240 });
    expect(h.uniformSets.length).toBe(before + 1);
    g.setFloorGrid("k2", 6, 4, new Int16Array(24));
    g.begin({ ...frame, width: 240 });
    expect(h.uniformSets.length).toBe(before + 2);
  });

  it("uploads a same-sized floor grid in place and ignores an unchanged key", () => {
    const g = createGpuSurfaces();
    g.prepare([wall, floor]);
    g.setFloorGrid("k", 3, 3, new Int16Array(9).fill(0));
    g.begin(frame);
    const meshes = h.uniformSets.length;
    g.setFloorGrid("k", 3, 3, new Int16Array(9).fill(1)); // same key: ignored
    g.setFloorGrid("k2", 3, 3, new Int16Array(9).fill(1)); // new key, same size: in place
    g.begin(frame);
    expect(h.uniformSets.length).toBe(meshes);
  });

  it("gives the sky its own sampler and rebuilds the mesh only when the sky changes", () => {
    const g = createGpuSurfaces();
    g.prepare([wall, floor]);
    g.setFloorGrid("k", 3, 3, new Int16Array(9));
    g.setSky(sky);
    g.begin(frame);
    expect(g.tileOf(sky)).toBe(-1); // not an atlas tile
    const n = h.uniformSets.length;
    g.setSky(sky); // unchanged
    g.begin(frame);
    expect(h.uniformSets.length).toBe(n);
    g.setSky(tex(300, 50));
    g.begin(frame);
    expect(h.uniformSets.length).toBe(n + 1);
    g.setSky(null);
    g.begin(frame);
    const u = g.end(frame) && (h.uniformSets[h.uniformSets.length - 1] as { uHasSky: number });
    expect(u.uHasSky).toBe(0);
  });

  it("rebuilds the mesh when the atlas changes", () => {
    const g = createGpuSurfaces();
    g.prepare([wall]);
    g.setFloorGrid("k", 3, 3, new Int16Array(9));
    g.begin(frame);
    const n = h.uniformSets.length;
    g.prepare([wall, floor]);
    g.begin(frame);
    expect(h.uniformSets.length).toBe(n + 1);
  });
});
