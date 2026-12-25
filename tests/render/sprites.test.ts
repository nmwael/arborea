import { describe, expect, it } from "vitest";
import * as PIXI from "pixi.js";
import type { SpriteAtlas } from "../../src/render/spriteAtlas";
import {
  createSpriteRenderer,
  type SpriteRenderStats,
  type SpriteRenderView,
} from "../../src/render/sprites";

function createTexture(w: number, h: number): PIXI.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  // Wrap the canvas in a real TextureSource so textureSize() reports real
  // dimensions (Texture.source is a TextureSource, not the raw canvas).
  const source = PIXI.TextureSource.from(canvas);
  return new PIXI.Texture({ source, frame: new PIXI.Rectangle(0, 0, w, h) });
}

const texA = createTexture(64, 96);
const texB = createTexture(64, 96);

const atlas: SpriteAtlas = {
  image: texA,
  frames: {
    "a#0": { x: 0, y: 0, w: 64, h: 96 },
    "b#0": { x: 70, y: 0, w: 64, h: 96 },
  },
  sprites: {
    a: {
      heightTiles: 1,
      anims: { idle: { frames: ["a#0"], fps: 1, loop: true } },
    },
    b: {
      heightTiles: 1,
      anims: { idle: { frames: ["b#0"], fps: 1, loop: true } },
    },
  },
};

const baseView: SpriteRenderView = {
  width: 320,
  height: 180,
  playerX: 1.5,
  playerY: 1.5,
  dir: 0,
  fov: Math.PI / 3,
  time: 0,
  sprites: [],
};

function render(
  viewOverrides: Partial<SpriteRenderView> = {},
  stats?: SpriteRenderStats,
) {
  const renderer = createSpriteRenderer();
  const view: SpriteRenderView = { ...baseView, ...viewOverrides };
  const zBuffer = new Float32Array(160).fill(10);
  const container = renderer.draw(view, atlas, zBuffer, 160, stats);
  return { container };
}

describe("sprite billboard renderer (PixiJS)", () => {
  describe("container", () => {
    it("returns a PIXI.Container", () => {
      const { container } = render({ sprites: [{ id: "a", x: 3.5, y: 1.5 }] });
      expect(container).toBeInstanceOf(PIXI.Container);
    });

    it("returns an empty container when there are no sprites", () => {
      const { container } = render();
      expect(container.children).toHaveLength(0);
    });
  });

  describe("projection and floor anchoring", () => {
    it("projects a sprite directly ahead to the centre with floor anchoring", () => {
      const { container } = render({ sprites: [{ id: "a", x: 3.5, y: 1.5 }] });
      expect(container.children).toHaveLength(1);
      const billboard = container.children[0];
      expect(billboard).toBeInstanceOf(PIXI.Sprite);
      expect(billboard.texture).toBeInstanceOf(PIXI.Texture);
      // Centered horizontally on screen (width 320 -> centre x = 160).
      expect(billboard.position.x).toBeCloseTo(160, 1);
      // Floor-anchored: bottom of the sprite sits at floorY = 135.
      expect(billboard.position.y).toBeCloseTo(135, 1);
      expect(billboard.anchor.x).toBeCloseTo(0.5, 2);
      expect(billboard.anchor.y).toBeCloseTo(1, 2);
      expect(billboard.width).toBeCloseTo(60, 1);
      expect(billboard.height).toBeCloseTo(90, 1);
      // No Canvas 2D drawImage is issued by the PixiJS sprite renderer.
      const stats: SpriteRenderStats = { visibleSprites: [], drawImageCalls: 0 };
      render({ sprites: [{ id: "a", x: 3.5, y: 1.5 }] }, stats);
      expect(stats.drawImageCalls).toBe(0);
    });
  });

  describe("occlusion", () => {
    it("emits nothing when the wall z-buffer is closer than the sprite", () => {
      const renderer = createSpriteRenderer();
      const stats: SpriteRenderStats = { visibleSprites: [], drawImageCalls: 0 };
      const zBuffer = new Float32Array(160).fill(1);
      const container = renderer.draw(
        { ...baseView, sprites: [{ id: "a", x: 3.5, y: 1.5 }] },
        atlas,
        zBuffer,
        160,
        stats,
      );
      expect(container.children).toHaveLength(0);
      expect(stats.visibleSprites).toEqual([]);
    });

    it("reports a sprite visible when any span column is unoccluded", () => {
      const zBuffer = new Float32Array(160).fill(10);
      zBuffer.fill(1, 0, 80);
      const { container } = render({ sprites: [{ id: "a", x: 3.5, y: 1.5 }] });
      // Sprite spans columns ~130-190; columns 160-190 are unoccluded (zBuffer 10).
      expect(container.children).toHaveLength(1);
    });
  });

  describe("depth sorting", () => {
    it("draws farther sprites before nearer sprites", () => {
      const renderer = createSpriteRenderer();
      const zBuffer = new Float32Array(160).fill(20);
      const container = renderer.draw(
        {
          ...baseView,
          sprites: [
            { id: "a", x: 3.5, y: 1.5 }, // nearer (depth ~2)
            { id: "b", x: 5.5, y: 1.5 }, // farther (depth ~4)
          ],
        },
        atlas,
        zBuffer,
        160,
      );
      expect(container.children).toHaveLength(2);
      const first = container.children[0] as PIXI.Sprite;
      const second = container.children[1] as PIXI.Sprite;
      // Farther sprite (b, frame x = 70) is emitted before the nearer one (a, frame x = 0).
      expect(first.texture.frame.x).toBeCloseTo(70, 1);
      expect(second.texture.frame.x).toBeCloseTo(0, 1);
    });
  });

  describe("culling", () => {
    it("skips sprites behind the camera or outside the field of view", () => {
      const renderer = createSpriteRenderer();
      const zBuffer = new Float32Array(160).fill(20);
      const container = renderer.draw(
        {
          ...baseView,
          sprites: [
            { id: "a", x: 0.5, y: 1.5 }, // behind the camera
            { id: "b", x: 1.5, y: 9.5 }, // outside FOV / depth 0
          ],
        },
        atlas,
        zBuffer,
        160,
      );
      expect(container.children).toHaveLength(0);
    });
  });

  describe("stats", () => {
    it("populates visibleSprites for each emitted billboard", () => {
      const stats: SpriteRenderStats = { visibleSprites: [], drawImageCalls: 0 };
      const { container } = render(
        { sprites: [{ id: "a", x: 3.5, y: 1.5 }] },
        stats,
      );
      expect(stats.visibleSprites).toEqual(["a"]);
      expect(container.children).toHaveLength(1);
    });
  });
});
