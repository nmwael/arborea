import { describe, expect, it } from "vitest";
import { buildMipChain, lodForFootprint, sampleChain, mipChainFor, createFramebuffer } from "../../src/render/surfaces";
import { Texture, CanvasSource } from "pixi.js";

function checker(w: number, h: number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (x + y) % 2 === 0 ? 255 : 0;
      d.set([v, v, v, 255], (y * w + x) * 4);
    }
  return d;
}
const red = (p: number) => p & 255;

describe("mip chain", () => {
  it("halves down to 1x1, rounding odd sizes up", () => {
    const sizes = buildMipChain(checker(200, 200), 200, 200).levels.map((l) => l.w);
    expect(sizes).toEqual([200, 100, 50, 25, 13, 7, 4, 2, 1]);
  });

  it("averages a checkerboard to mid grey instead of keeping its noise", () => {
    const chain = buildMipChain(checker(16, 16), 16, 16);
    const top = chain.levels[chain.levels.length - 1]!;
    expect(top.data[0]).toBeGreaterThan(120);
    expect(top.data[0]).toBeLessThan(135);
  });
});

describe("lodForFootprint", () => {
  it("stays on level 0 while a texel covers a pixel or more", () => {
    expect(lodForFootprint(0.3, 8)).toBe(0);
    expect(lodForFootprint(1, 8)).toBe(0);
  });
  it("climbs one level per doubling and clamps", () => {
    expect(lodForFootprint(4, 8)).toBe(2);
    expect(lodForFootprint(1000, 3)).toBe(3);
    expect(lodForFootprint(Number.NaN, 8)).toBe(0);
  });
});

describe("sampleChain", () => {
  const chain = buildMipChain(checker(16, 16), 16, 16);
  it("returns exact, crisp texels when magnified", () => {
    expect(red(sampleChain(chain, 0.01, 0.01, 0.5, true, false))).toBe(255);
    expect(red(sampleChain(chain, 0.07, 0.01, 0.5, true, false))).toBe(0);
  });
  it("returns the averaged colour when minified (no shimmer)", () => {
    const a = red(sampleChain(chain, 0.01, 0.01, 64, true, false));
    const b = red(sampleChain(chain, 0.07, 0.01, 64, true, false));
    expect(a).toBe(b);
    expect(a).toBeGreaterThan(120);
    expect(a).toBeLessThan(135);
  });
  it("wraps u and, for floors, v", () => {
    expect(sampleChain(chain, 1.01, 0.01, 0.5, true, false)).toBe(sampleChain(chain, 0.01, 0.01, 0.5, true, false));
    expect(sampleChain(chain, 0.01, 1.01, 0.5, true, false)).toBe(sampleChain(chain, 0.01, 0.01, 0.5, true, false));
  });
  it("blends neighbours when smooth is forced", () => {
    const mid = red(sampleChain(chain, 1 / 16, 0.5 / 16, 0.5, false, true));
    expect(mid).toBeGreaterThan(60);
    expect(mid).toBeLessThan(200);
  });
});

describe("mipChainFor", () => {
  it("returns null for null texture", () => {
    expect(mipChainFor(null as any)).toBeNull();
  });

  it("returns null for undefined texture", () => {
    expect(mipChainFor(undefined as any)).toBeNull();
  });

  it("returns null when texture has no source", () => {
    const texture = new Texture({ source: new CanvasSource(document.createElement("canvas") as HTMLCanvasElement) });
    expect(mipChainFor(texture)).toBeNull();
  });
});

describe("createFramebuffer", () => {
  it("returns null for zero width", () => {
    expect(createFramebuffer(0, 100)).toBeNull();
  });

  it("returns null for zero height", () => {
    expect(createFramebuffer(100, 0)).toBeNull();
  });
});
