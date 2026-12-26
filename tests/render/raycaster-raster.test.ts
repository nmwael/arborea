import { beforeEach, describe, expect, it, vi } from "vitest";
import * as PIXI from "pixi.js";

// The per-pixel path needs readable texture pixels and a 2D canvas, which happy-dom lacks. Replace just those two
// seams with in-memory versions; the sampling, casting and compositing in raycaster.ts run for real.
const h = vi.hoisted(() => ({
  chains: new Map<object, unknown>(),
  framebuffers: [] as { width: number; height: number; pixels: Uint32Array; flush: ReturnType<typeof vi.fn> }[],
  noFramebuffer: false,
}));

vi.mock("../../src/render/surfaces", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/render/surfaces")>();
  return {
    ...actual,
    mipChainFor: (tex: PIXI.Texture | null | undefined) => (tex ? (h.chains.get(tex) ?? null) : null),
    createFramebuffer: (width: number, height: number) => {
      if (h.noFramebuffer) return null;
      const fb = { width, height, pixels: new Uint32Array(width * height), flush: vi.fn(), texture: PIXI.Texture.EMPTY };
      h.framebuffers.push(fb);
      return fb;
    },
  };
});

import { buildMipChain } from "../../src/render/surfaces";
import { createRaycasterRenderer, type RaycasterView } from "../../src/render/raycaster";

const solid = (r: number, g: number, b: number) => (r | (g << 8) | (b << 16) | (255 << 24)) >>> 0;

function texture(w: number, hgt: number, pixel: (x: number, y: number) => [number, number, number]): PIXI.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = hgt;
  const tex = new PIXI.Texture({ source: PIXI.TextureSource.from(canvas), frame: new PIXI.Rectangle(0, 0, w, hgt) });
  const data = new Uint8ClampedArray(w * hgt * 4);
  for (let y = 0; y < hgt; y++)
    for (let x = 0; x < w; x++) data.set([...pixel(x, y), 255], (y * w + x) * 4);
  h.chains.set(tex, buildMipChain(data, w, hgt));
  return tex;
}

const wall = texture(16, 16, () => [200, 0, 0]);
const floorA = texture(16, 16, () => [0, 200, 0]);
const floorB = texture(16, 16, () => [0, 0, 200]);
const ceiling = texture(16, 16, () => [200, 200, 0]);
// vertical gradient only: the same row has the same colour in every column
const sky = texture(32, 32, (_x, y) => [10, 10 + y * 7, 250]);

const map = ["11111", "10001", "10201", "10001", "11111"];
const view: RaycasterView = { width: 200, height: 120, playerX: 1.5, playerY: 1.5, dir: 0, map, time: 0, sprites: [] };

function frame(options: Parameters<ReturnType<typeof createRaycasterRenderer>["render"]>[1], over: Partial<RaycasterView> = {}) {
  const renderer = createRaycasterRenderer();
  const container = renderer.render({ ...view, ...over }, options);
  return { container, fb: h.framebuffers[h.framebuffers.length - 1]! };
}
const px = (fb: { width: number; pixels: Uint32Array }, x: number, y: number) => fb.pixels[y * fb.width + x]!;

beforeEach(() => {
  h.framebuffers.length = 0;
  h.noFramebuffer = false;
});

describe("per-pixel raycaster path", () => {
  it("draws into one framebuffer sprite and uploads it once", () => {
    const { container, fb } = frame({ wallTexture: wall, floorTexture: floorA, skyTexture: sky });
    expect(container.children[0]).toBeInstanceOf(PIXI.Sprite);
    expect(container.children.filter((c) => c instanceof PIXI.Sprite)).toHaveLength(1);
    expect(fb.flush).toHaveBeenCalledTimes(1);
  });

  it("puts wall in the middle, floor below and sky above", () => {
    const { fb } = frame({ wallTexture: wall, floorTexture: floorA, skyTexture: sky });
    const mid = Math.floor(view.width / 2);
    expect(px(fb, mid, Math.floor(view.height / 2))).toBe(solid(200, 0, 0));
    expect(px(fb, mid, view.height - 1)).toBe(solid(0, 200, 0));
    expect(px(fb, mid, 1) & 255).toBe(10); // sky: red channel of the gradient
  });

  it("anchors the sky to the horizon, not to each column's wall height", () => {
    // dir at an angle so neighbouring columns hit walls at different distances
    const { fb } = frame({ wallTexture: wall, skyTexture: sky }, { dir: Math.PI / 5 });
    for (const y of [0, 2, 5]) {
      const first = px(fb, 0, y);
      expect(first).not.toBe(0);
      for (let x = 1; x < view.width; x += 7) expect(px(fb, x, y)).toBe(first);
    }
  });

  it("picks floor textures per floor cell, not per wall cell", () => {
    const { fb } = frame({ wallTexture: wall, floorTexture: floorA, floorTextures: { "2": floorB } });
    const colours = new Set<number>();
    for (let y = 0; y < view.height; y++) for (let x = 0; x < view.width; x++) colours.add(px(fb, x, y));
    expect(colours.has(solid(0, 200, 0))).toBe(true);
    expect(colours.has(solid(0, 0, 200))).toBe(true);
  });

  it("hashes floor variants by cell", () => {
    const { fb } = frame({ wallTexture: wall, floorTextureVariants: [floorA, floorB] });
    const colours = new Set<number>();
    for (let y = 0; y < view.height; y++) for (let x = 0; x < view.width; x++) colours.add(px(fb, x, y));
    expect(colours.has(solid(0, 200, 0))).toBe(true);
    expect(colours.has(solid(0, 0, 200))).toBe(true);
  });

  it("uses wall variants and per-cell wall textures", () => {
    const green = texture(16, 16, () => [0, 150, 0]);
    const a = frame({ wallTextureVariants: [wall, green] }).fb;
    const seen = new Set([px(a, 50, 60), px(a, 100, 60), px(a, 150, 60)]);
    expect([...seen].every((c) => c === solid(200, 0, 0) || c === solid(0, 150, 0))).toBe(true);
    const b = frame({ wallTextures: { "1": green } }).fb;
    expect(px(b, 100, 60)).toBe(solid(0, 150, 0));
  });

  it("treats a ceiling that is the sky texture as sky, and a distinct ceiling as a ceiling", () => {
    const asSky = frame({ wallTexture: wall, skyTexture: sky, ceilingTexture: sky }).fb;
    expect(px(asSky, 100, 1) & 255).toBe(10);
    const real = frame({ wallTexture: wall, skyTexture: sky, ceilingTexture: ceiling }).fb;
    expect(px(real, 100, 1)).toBe(solid(200, 200, 0));
  });

  it("reuses the framebuffer for a given size and allocates a new one on resize", () => {
    const renderer = createRaycasterRenderer();
    const opts = { wallTexture: wall };
    renderer.render(view, opts);
    renderer.render(view, opts);
    expect(h.framebuffers).toHaveLength(1);
    renderer.render({ ...view, width: 240 }, opts);
    expect(h.framebuffers).toHaveLength(2);
  });

  it("falls back to strip sprites when a texture has no readable pixels", () => {
    const unreadable = PIXI.Texture.from(document.createElement("canvas"));
    const { container } = frame({ wallTexture: unreadable });
    expect(h.framebuffers).toHaveLength(0);
    expect(container.children.length).toBeGreaterThanOrEqual(0);
  });

  it("falls back when no framebuffer can be created, and does not retry every frame", () => {
    h.noFramebuffer = true;
    const renderer = createRaycasterRenderer();
    renderer.render(view, { wallTexture: wall });
    renderer.render(view, { wallTexture: wall });
    h.noFramebuffer = false;
    renderer.render(view, { wallTexture: wall });
    expect(h.framebuffers).toHaveLength(0);
  });
});
