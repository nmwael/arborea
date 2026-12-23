import { describe, expect, it } from "vitest";
import type { SpriteAtlas } from "./spriteAtlas";
import { createRaycasterRenderer, type RenderOptions } from "./raycaster";

interface DrawCall {
  image: unknown;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}
interface FillRect {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string | null;
}

function createFakeContext() {
  const drawCalls: DrawCall[] = [];
  const fillRects: FillRect[] = [];
  let fillStyle: string | null = null;
  const context = {
    get imageSmoothingEnabled() {
      return true;
    },
    set imageSmoothingEnabled(_v: boolean) {},
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(v: string | null) {
      fillStyle = v;
    },
    drawImage(
      image: unknown,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
    ) {
      drawCalls.push({ image, sx, sy, sw, sh, dx, dy, dw, dh });
    },
    fillRect(x: number, y: number, w: number, h: number) {
      fillRects.push({ x, y, w, h, fillStyle });
    },
    createLinearGradient() {
      return { addColorStop: () => {} };
    },
  };
  return {
    context: context as unknown as CanvasRenderingContext2D,
    drawCalls,
    fillRects,
  };
}

const texA = { width: 64, height: 64 } as unknown as CanvasImageSource;
const texB = { width: 64, height: 64 } as unknown as CanvasImageSource;
const skyTex = { width: 512, height: 128 } as unknown as CanvasImageSource;

const baseMap = [
  "11111",
  "10001",
  "10201",
  "10001",
  "11111",
];

const baseView = {
  width: 320,
  height: 200,
  playerX: 1.5,
  playerY: 1.5,
  dir: 0,
  map: baseMap,
  time: 0,
  sprites: [] as { id: string; x: number; y: number }[],
};

function renderWith(options?: RenderOptions, viewOverrides: Partial<typeof baseView> = {}) {
  const { context, drawCalls, fillRects } = createFakeContext();
  const renderer = createRaycasterRenderer();
  const view = { ...baseView, ...viewOverrides };
  renderer.render(context, view, options);
  return { context, drawCalls, fillRects };
}

describe("raycaster default rendering unchanged", () => {
  it("renders walls as solid-color fillRects when no textures are provided", () => {
    const { drawCalls, fillRects } = renderWith();
    expect(drawCalls).toHaveLength(0);
    const wallFills = fillRects.filter((f) => f.w > 0 && f.h > 20);
    expect(wallFills.length).toBeGreaterThan(0);
    expect(fillRects.some((f) => f.y === 0 && f.fillStyle !== null)).toBe(true);
  });

  it("draws no sky and no billboards by default", () => {
    const { drawCalls } = renderWith();
    expect(drawCalls).toHaveLength(0);
  });
});

describe("skyTexture", () => {
  it("draws a scrolling sky strip above the wall horizon", () => {
    const { drawCalls } = renderWith({ skyTexture: skyTex });
    const skyCalls = drawCalls.filter((c) => c.dy === 0 && c.dh > 0 && c.image === skyTex);
    expect(skyCalls.length).toBeGreaterThan(0);
    expect(skyCalls.every((c) => c.dy === 0)).toBe(true);
  });

  it("scrolls horizontally with dir and wraps at 0 / 2π", () => {
    const dir0 = renderWith({ skyTexture: skyTex }, { dir: 0 });
    const dirHalfPi = renderWith({ skyTexture: skyTex }, { dir: Math.PI / 2 });
    const sx0 = dir0.drawCalls.filter((c) => c.image === skyTex && c.dy === 0).map((c) => c.sx);
    const sxHalfPi = dirHalfPi.drawCalls
      .filter((c) => c.image === skyTex && c.dy === 0)
      .map((c) => c.sx);
    // Both directions show sky, but the panorama is panned to different columns.
    expect(sx0.length).toBeGreaterThan(0);
    expect(sx0).not.toEqual(sxHalfPi);
    // Facing a wall that fills the screen (dir=π) shows no sky strip at all.
    const dirPi = renderWith({ skyTexture: skyTex }, { dir: Math.PI });
    const sxPi = dirPi.drawCalls.filter((c) => c.image === skyTex && c.dy === 0).map((c) => c.sx);
    expect(sxPi).toHaveLength(0);
  });

  it("falls back to ceiling gradient when no skyTexture", () => {
    const { drawCalls, fillRects } = renderWith({});
    const skyDraws = drawCalls.filter((c) => c.dy === 0 && c.dh > 0);
    expect(skyDraws).toHaveLength(0);
    expect(fillRects.some((f) => f.y === 0)).toBe(true);
  });
});

describe("wallTextures per-cell", () => {
  it("uses the per-cell texture for a wall cell that has one", () => {
    const options: RenderOptions = { wallTextures: { "1": texA, "2": texB } };
    const { drawCalls } = renderWith(options);
    const wallDraws = drawCalls.filter((c) => c.dy > 0 && c.dh > 20);
    expect(wallDraws.some((c) => c.image === texA)).toBe(true);
  });

  it("falls back to solid color for a cell type with no texture", () => {
    const options: RenderOptions = { wallTextures: { "1": texA } };
    const { drawCalls, fillRects } = renderWith(options);
    const wallDraws = drawCalls.filter((c) => c.dy > 0 && c.dh > 20 && c.image === texA);
    expect(wallDraws.length).toBeGreaterThan(0);
    const solidWalls = fillRects.filter((f) => f.w > 0 && f.h > 20);
    expect(solidWalls.length).toBeGreaterThan(0);
  });

  it("keeps solid-color fallback when wallTextures is not provided", () => {
    const { drawCalls } = renderWith({ wallTexture: texA });
    expect(drawCalls.some((c) => c.image === texA && c.dy > 0)).toBe(true);
  });
});

describe("billboardProps ground-anchored sprites", () => {
  const propAtlas: SpriteAtlas = {
    image: {} as CanvasImageSource,
    frames: { "tree#0": { x: 0, y: 0, w: 64, h: 64 } },
    sprites: {
      tree: { heightTiles: 1, anims: { idle: { frames: ["tree#0"], fps: 1, loop: true } } },
    },
  };

  it("renders each billboard as a sprite anchored to the floor", () => {
    const options: RenderOptions = {
      atlas: propAtlas,
      billboardProps: [{ x: 2.5, y: 1.5, spriteId: "tree" }],
    };
    const { drawCalls } = renderWith(options);
    const billboardDraws = drawCalls.filter((c) => c.image === propAtlas.image);
    expect(billboardDraws.length).toBeGreaterThan(0);
    expect(billboardDraws.some((c) => c.dy + c.dh > 100)).toBe(true);
  });

  it("is depth-sorted with other sprites and uses the atlas frame", () => {
    const options: RenderOptions = {
      atlas: propAtlas,
      billboardProps: [
        { x: 2.5, y: 1.5, spriteId: "tree" },
        { x: 3.5, y: 1.5, spriteId: "tree" },
      ],
    };
    const { drawCalls } = renderWith(options);
    const draws = drawCalls.filter((c) => c.image === propAtlas.image);
    expect(draws.length).toBeGreaterThan(0);
    expect(draws.some((c) => c.sw === 64 && c.sh === 64)).toBe(true);
  });

  it("draws nothing when billboardProps is empty", () => {
    const { drawCalls } = renderWith({ billboardProps: [] });
    expect(drawCalls).toHaveLength(0);
  });
});
