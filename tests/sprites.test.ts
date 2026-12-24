import { describe, expect, it } from "vitest";
import { createSpriteRenderer, type SpriteRenderStats } from "../src/render/sprites";
import type { SpriteAtlas, SpriteDef } from "../src/render/spriteAtlas";

interface DrawCall {
  sourceX: number;
  sourceY: number;
  sourceWidth: number;
  sourceHeight: number;
  destX: number;
  destY: number;
  destWidth: number;
  destHeight: number;
}

function createFakeContext() {
  const calls: DrawCall[] = [];
  const context = {
    imageSmoothingEnabled: true,
    drawImage(
      _image: unknown,
      sourceX: number,
      sourceY: number,
      sourceWidth: number,
      sourceHeight: number,
      destX: number,
      destY: number,
      destWidth: number,
      destHeight: number,
    ) {
      calls.push({ sourceX, sourceY, sourceWidth, sourceHeight, destX, destY, destWidth, destHeight });
    },
  };
  return { context: context as unknown as CanvasRenderingContext2D, calls };
}

function makeAtlas(frames: SpriteAtlas["frames"], sprites: Record<string, SpriteDef>): SpriteAtlas {
  return { image: {} as CanvasImageSource, frames, sprites };
}

const basicAtlas = makeAtlas(
  {
    "a#0": { x: 0, y: 0, w: 64, h: 96 },
    "b#0": { x: 70, y: 0, w: 64, h: 96 },
  },
  {
    a: { heightTiles: 1, anims: { idle: { frames: ["a#0"], fps: 1, loop: true } } },
    b: { heightTiles: 1, anims: { idle: { frames: ["b#0"], fps: 1, loop: true } } },
  },
);

const baseView = {
  width: 320,
  height: 180,
  playerX: 1.5,
  playerY: 1.5,
  dir: 0,
  fov: Math.PI / 3,
  time: 0,
};

describe("sprite billboard renderer", () => {
  it("projects a sprite directly ahead to the centre with floor anchoring", () => {
    const { context, calls } = createFakeContext();
    const renderer = createSpriteRenderer();
    const stats: SpriteRenderStats = { visibleSprites: [], drawImageCalls: 0 };
    const zBuffer = new Float32Array(160).fill(10);
    renderer.draw(
      context,
      { ...baseView, sprites: [{ id: "a", x: 3.5, y: 1.5 }] },
      basicAtlas,
      zBuffer,
      160,
      stats,
    );
    expect(context.imageSmoothingEnabled).toBe(false);
    expect(calls.length).toBeGreaterThan(0);
    const totalWidth = calls.reduce((sum, call) => sum + call.destWidth, 0);
    const minX = Math.min(...calls.map((call) => call.destX));
    expect(totalWidth).toBe(60);
    expect(minX).toBe(130);
    expect(calls[0].destY).toBe(45);
    expect(calls[0].destHeight).toBe(90);
    expect(stats.visibleSprites).toEqual(["a"]);
    expect(stats.drawImageCalls).toBe(calls.length);
  });

  it("draws nothing when the wall z-buffer is closer than the sprite", () => {
    const { context, calls } = createFakeContext();
    const renderer = createSpriteRenderer();
    const stats: SpriteRenderStats = { visibleSprites: [], drawImageCalls: 0 };
    const zBuffer = new Float32Array(160).fill(1);
    renderer.draw(
      context,
      { ...baseView, sprites: [{ id: "a", x: 3.5, y: 1.5 }] },
      basicAtlas,
      zBuffer,
      160,
      stats,
    );
    expect(calls).toHaveLength(0);
    expect(stats.visibleSprites).toEqual([]);
  });

  it("clips occluded columns and reports partially visible sprites", () => {
    const { context, calls } = createFakeContext();
    const renderer = createSpriteRenderer();
    const stats: SpriteRenderStats = { visibleSprites: [], drawImageCalls: 0 };
    const zBuffer = new Float32Array(160).fill(10);
    zBuffer.fill(1, 0, 80);
    renderer.draw(
      context,
      { ...baseView, sprites: [{ id: "a", x: 3.5, y: 1.5 }] },
      basicAtlas,
      zBuffer,
      160,
      stats,
    );
    expect(calls.length).toBeGreaterThan(0);
    expect(Math.min(...calls.map((call) => call.destX))).toBe(160);
    expect(stats.visibleSprites).toEqual(["a"]);
  });

  it("draws farther sprites before nearer sprites", () => {
    const { context, calls } = createFakeContext();
    const renderer = createSpriteRenderer();
    const zBuffer = new Float32Array(160).fill(20);
    renderer.draw(
      context,
      {
        ...baseView,
        sprites: [
          { id: "a", x: 3.5, y: 1.5 },
          { id: "b", x: 5.5, y: 1.5 },
        ],
      },
      basicAtlas,
      zBuffer,
      160,
    );
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0].sourceY).toBe(basicAtlas.frames["b#0"].y);
    expect(calls[0].sourceX).toBeGreaterThanOrEqual(basicAtlas.frames["b#0"].x);
  });

  it("skips sprites behind the camera or outside the field of view", () => {
    const { context, calls } = createFakeContext();
    const renderer = createSpriteRenderer();
    const zBuffer = new Float32Array(160).fill(20);
    renderer.draw(
      context,
      {
        ...baseView,
        sprites: [
          { id: "a", x: 0.5, y: 1.5 },
          { id: "b", x: 1.5, y: 9.5 },
        ],
      },
      basicAtlas,
      zBuffer,
      160,
    );
    expect(calls).toHaveLength(0);
  });
});
