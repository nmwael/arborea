import { describe, expect, it } from "vitest";
import * as PIXI from "pixi.js";
import type { SpriteAtlas } from "../../src/render/spriteAtlas";
import {
  createRaycasterRenderer,
  type RaycasterView,
  type RenderOptions,
} from "../../src/render/raycaster";

function createTexture(w: number, h: number): PIXI.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  // Wrap the canvas in a real TextureSource so textureSize() reports real
  // dimensions (Texture.source is a TextureSource, not the raw canvas).
  const source = PIXI.TextureSource.from(canvas);
  return new PIXI.Texture({ source, frame: new PIXI.Rectangle(0, 0, w, h) });
}

const texA = createTexture(64, 64);
const texB = createTexture(64, 64);
const skyTex = createTexture(512, 128);
const ceilingTex = createTexture(64, 64);

const baseMap = [
  "11111",
  "10001",
  "10201",
  "10001",
  "11111",
];

const baseView: RaycasterView = {
  width: 320,
  height: 200,
  playerX: 1.5,
  playerY: 1.5,
  dir: 0,
  map: baseMap,
  time: 0,
  sprites: [],
};

function renderWith(options?: RenderOptions, viewOverrides: Partial<RaycasterView> = {}) {
  const renderer = createRaycasterRenderer();
  const view: RaycasterView = { ...baseView, ...viewOverrides };
  return renderer.render(view, options);
}

function stripSprites(container: PIXI.Container): PIXI.Sprite[] {
  return container.children.filter((child): child is PIXI.Sprite => child instanceof PIXI.Sprite);
}

function billboardContainer(container: PIXI.Container): PIXI.Container | undefined {
  return container.children.find(
    (child) => child instanceof PIXI.Container && !(child instanceof PIXI.Sprite),
  ) as PIXI.Container | undefined;
}

function expectStripSprite(sprite: PIXI.Sprite): void {
  expect(sprite.texture).toBeInstanceOf(PIXI.Texture);
  expect(typeof sprite.position.x).toBe("number");
  expect(typeof sprite.position.y).toBe("number");
  expect(typeof sprite.width).toBe("number");
  expect(typeof sprite.height).toBe("number");
}

describe("raycaster PixiJS renderer", () => {
  describe("container", () => {
    it("returns a PIXI.Container", () => {
      const container = renderWith({ wallTexture: texA });
      expect(container).toBeInstanceOf(PIXI.Container);
    });

    it("has sprite children when wall/floor/sky textures are provided", () => {
      const container = renderWith({
        wallTexture: texA,
        floorTexture: texA,
        skyTexture: skyTex,
      });
      expect(container.children.length).toBeGreaterThan(0);
      container.children.forEach((child) => {
        expect(child).toBeInstanceOf(PIXI.Sprite);
      });
    });

    it("every sprite exposes texture, position and size", () => {
      const container = renderWith({
        wallTexture: texA,
        floorTexture: texB,
        skyTexture: skyTex,
        ceilingTexture: ceilingTex,
      });
      const strips = stripSprites(container);
      expect(strips.length).toBeGreaterThan(0);
      strips.forEach(expectStripSprite);
    });
  });

  describe("wall sprites", () => {
    it("creates wall sprites when wallTexture is provided", () => {
      const container = renderWith({ wallTexture: texA });
      const walls = stripSprites(container).filter((s) => s.texture.source === texA.source);
      expect(walls.length).toBeGreaterThan(0);
      walls.forEach(expectStripSprite);
    });

    it("renders an all-wall map with wall sprites and no sky band", () => {
      const allWalls = ["111", "111", "111"];
      const container = renderWith(
        { wallTexture: texA },
        { map: allWalls, playerX: 1, playerY: 1 },
      );
      const walls = stripSprites(container).filter((s) => s.texture.source === texA.source);
      expect(walls.length).toBeGreaterThan(0);
      // The wall fills the screen, so no sky strip is emitted above the horizon.
      expect(
        stripSprites(container).filter((s) => s.texture.source === skyTex.source),
      ).toHaveLength(0);
    });
  });

  describe("floor sprites", () => {
    it("creates floor sprites when floorTexture is provided", () => {
      const container = renderWith({ floorTexture: texA });
      const floors = stripSprites(container).filter((s) => s.texture.source === texA.source);
      expect(floors.length).toBeGreaterThan(0);
      floors.forEach(expectStripSprite);
    });
  });

  describe("floor texture variants", () => {
    it("selects different floor variants for different floor cells by hash", () => {
      const container = renderWith({ floorTextureVariants: [texA, texB] });
      const floors = stripSprites(container).filter(
        (s) => s.texture.source === texA.source || s.texture.source === texB.source,
      );
      expect(floors.length).toBeGreaterThan(0);
      const sources = new Set(floors.map((s) => s.texture.source));
      expect(sources.has(texA.source)).toBe(true);
      expect(sources.has(texB.source)).toBe(true);
      for (const source of sources) {
        expect([texA, texB].some((t) => t.source === source)).toBe(true);
      }
    });
  });

  describe("sky sprite", () => {
    it("creates a sky sprite when skyTexture is provided", () => {
      const container = renderWith({ skyTexture: skyTex });
      const sky = stripSprites(container).filter((s) => s.texture.source === skyTex.source);
      expect(sky.length).toBeGreaterThan(0);
      // Sky strips are anchored at the top of the screen.
      sky.forEach((s) => expect(s.position.y).toBe(0));
      sky.forEach(expectStripSprite);
    });
  });

  describe("ceiling sprites", () => {
    it("creates ceiling sprites when ceilingTexture is provided", () => {
      const container = renderWith({ ceilingTexture: ceilingTex });
      const ceiling = stripSprites(container).filter(
        (s) => s.texture.source === ceilingTex.source,
      );
      expect(ceiling.length).toBeGreaterThan(0);
      ceiling.forEach(expectStripSprite);
    });
  });

  describe("wall texture variants", () => {
    // A vertical wall column at x=3 spanning rows 0-2. Rays fanning in Y hit it
    // at mapY 0, 1 or 2, so the per-cell hash (x+y parity for 2 variants) picks
    // both texA and texB across different cells.
    const variantMap = ["00010", "00010", "00010", "00000", "00000"];

    it("selects different wall variants for different cells by hash", () => {
      const container = renderWith(
        { wallTextureVariants: [texA, texB] },
        { map: variantMap },
      );
      const walls = stripSprites(container);
      expect(walls.length).toBeGreaterThan(0);
      const sources = new Set(walls.map((s) => s.texture.source));
      expect(sources.has(texA.source)).toBe(true);
      expect(sources.has(texB.source)).toBe(true);
      // Only the provided variants are used for wall strips.
      for (const source of sources) {
        expect([texA, texB].some((t) => t.source === source)).toBe(true);
      }
    });
  });

  describe("sprite depth sorting", () => {
    it("sorts billboard sprites far-to-near", () => {
      const atlas: SpriteAtlas = {
        image: createTexture(128, 128),
        frames: {
          "far#0": { x: 0, y: 0, w: 32, h: 32 },
          "near#0": { x: 32, y: 0, w: 32, h: 32 },
        },
        sprites: {
          far: {
            heightTiles: 1,
            anims: { idle: { frames: ["far#0"], fps: 1, loop: true } },
          },
          near: {
            heightTiles: 1,
            anims: { idle: { frames: ["near#0"], fps: 1, loop: true } },
          },
        },
      };
      const container = renderWith(
        { atlas },
        {
          sprites: [
            { id: "far", x: 3.5, y: 1.5 },
            { id: "near", x: 2.5, y: 1.5 },
          ],
        },
      );
      const bc = billboardContainer(container);
      expect(bc).toBeDefined();
      const billboards = stripSprites(bc!);
      expect(billboards.length).toBe(2);
      // Farther sprite (depth ~2) is emitted before the nearer one (depth ~1).
      expect(billboards[0].texture.frame.x).toBe(0);
      expect(billboards[1].texture.frame.x).toBe(32);
    });
  });

  describe("all layers", () => {
    it("renders wall, floor, sky and ceiling strips", () => {
      const container = renderWith({
        wallTexture: texA,
        floorTexture: texB,
        skyTexture: skyTex,
        ceilingTexture: ceilingTex,
      });
      const strips = stripSprites(container);
      expect(strips.length).toBeGreaterThan(0);
      expect(strips.filter((s) => s.texture.source === texA.source).length).toBeGreaterThan(0); // wall
      expect(strips.filter((s) => s.texture.source === texB.source).length).toBeGreaterThan(0); // floor
      expect(strips.filter((s) => s.texture.source === skyTex.source).length).toBeGreaterThan(0); // sky
      expect(strips.filter((s) => s.texture.source === ceilingTex.source).length).toBeGreaterThan(0); // ceiling
      strips.forEach(expectStripSprite);
    });
  });

  describe("no billboard sprites", () => {
    it("still renders wall/floor/sky strips without an atlas", () => {
      const container = renderWith({
        wallTexture: texA,
        floorTexture: texB,
        skyTexture: skyTex,
      });
      expect(container.children.length).toBeGreaterThan(0);
      // No atlas → no nested billboard sprite container.
      expect(billboardContainer(container)).toBeUndefined();
      const strips = stripSprites(container);
      expect(strips.length).toBeGreaterThan(0);
      strips.forEach(expectStripSprite);
    });
  });
});
