import { afterEach, describe, expect, it, vi } from "vitest";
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

// ---------- canvas fixture ----------
//
// happy-dom has no 2D canvas context, so the pixel-reading paths of mipChainFor and
// createFramebuffer (browser-only by design: they return null where no canvas exists) are
// exercised here against a minimal fake of the browser canvas API. The fake mirrors the
// spec where it matters: ImageData/createImageData throw on non-positive sizes, so
// zero-dimension framebuffers fail through the same path a browser takes.

class FakeImageData {
  readonly data: Uint8ClampedArray;
  constructor(readonly width: number, readonly height: number) {
    if (!(width > 0) || !(height > 0)) throw new Error("IndexSizeError");
    this.data = new Uint8ClampedArray(width * height * 4);
  }
}

class FakeContext2D {
  fillStyle = "#000000";
  constructor(private readonly canvas: FakeCanvas) {}

  fillRect(x: number, y: number, w: number, h: number): void {
    const m = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(this.fillStyle);
    const r = m ? parseInt(m[1]!, 16) : 0;
    const g = m ? parseInt(m[2]!, 16) : 0;
    const b = m ? parseInt(m[3]!, 16) : 0;
    const { pixels, width } = this.canvas;
    for (let yy = Math.max(0, y); yy < Math.min(this.canvas.height, y + h); yy++)
      for (let xx = Math.max(0, x); xx < Math.min(width, x + w); xx++) {
        const i = (yy * width + xx) * 4;
        pixels[i] = r;
        pixels[i + 1] = g;
        pixels[i + 2] = b;
        pixels[i + 3] = 255;
      }
  }

  /** Nearest-neighbour copy of src into this canvas at (dx, dy), sized (dw, dh). */
  drawImage(src: FakeCanvas, dx: number, dy: number, dw: number, dh: number): void {
    for (let y = 0; y < dh; y++)
      for (let x = 0; x < dw; x++) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= this.canvas.width || ty >= this.canvas.height) continue;
        const sx = Math.min(src.width - 1, Math.floor((x / dw) * src.width));
        const sy = Math.min(src.height - 1, Math.floor((y / dh) * src.height));
        const si = (sy * src.width + sx) * 4;
        this.canvas.pixels.set(src.pixels.subarray(si, si + 4), (ty * this.canvas.width + tx) * 4);
      }
  }

  getImageData(x: number, y: number, w: number, h: number): FakeImageData {
    const img = new FakeImageData(w, h);
    const start = (y * this.canvas.width + x) * 4;
    img.data.set(this.canvas.pixels.subarray(start, start + w * h * 4));
    return img;
  }

  createImageData(w: number, h: number): FakeImageData {
    return new FakeImageData(w, h);
  }

  putImageData(img: FakeImageData, x: number, y: number): void {
    this.canvas.pixels.set(img.data.subarray(0, img.width * img.height * 4), (y * this.canvas.width + x) * 4);
  }
}

class FakeCanvas {
  static readonly instances: FakeCanvas[] = [];
  readonly pixels: Uint8ClampedArray;
  #ctx: FakeContext2D | null = null;
  constructor(readonly width: number, readonly height: number) {
    this.pixels = new Uint8ClampedArray(width * height * 4);
    FakeCanvas.instances.push(this);
  }
  getContext(_type: string): FakeContext2D | null {
    return (this.#ctx ??= new FakeContext2D(this));
  }
}

/** A canvas whose 2D context cannot be created: mipChainFor must report null for its pixels. */
class ContextlessCanvas extends FakeCanvas {
  getContext(): null {
    return null;
  }
}

/** A canvas whose 2D context fails when pixels are read: mipChainFor must catch and report null. */
class BrokenReadCanvas extends FakeCanvas {
  getContext(_type: string): FakeContext2D {
    const ctx = super.getContext("2d")!;
    ctx.drawImage = () => {
      throw new Error("read failed");
    };
    return ctx;
  }
}

/** A canvas factory that always throws, like a browser refusing the allocation. */
class ThrowingOffscreenCanvas {
  constructor(_w: number, _h: number) {
    throw new Error("IndexSizeError");
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeCanvas.instances.length = 0;
});

/** A real pixi Texture backed by a fake canvas filled with `fill`. */
function canvasTexture(w: number, h: number, fill: string): Texture {
  const canvas = new FakeCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
  return new Texture({
    source: new CanvasSource({ resource: canvas as unknown as HTMLCanvasElement, scaleMode: "nearest" }),
  });
}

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

  it("builds a mip chain from a canvas-backed texture", () => {
    vi.stubGlobal("OffscreenCanvas", FakeCanvas);
    const chain = mipChainFor(canvasTexture(16, 16, "#ff0000"));
    expect(chain).not.toBeNull();
    expect(chain!.levels.length).toBe(5); // 16 -> 8 -> 4 -> 2 -> 1
    expect(chain!.levels[0]!.w).toBe(16);
    expect(chain!.levels[0]!.h).toBe(16);
    expect(Array.from(chain!.levels[0]!.data.subarray(0, 4))).toEqual([255, 0, 0, 255]);
    expect(chain!.levels[chain.levels.length - 1]!.data[0]).toBe(255); // red survives every level
  });

  it("caches the chain per source", () => {
    vi.stubGlobal("OffscreenCanvas", FakeCanvas);
    const tex = canvasTexture(8, 8, "#ff0000");
    expect(mipChainFor(tex)).toBe(mipChainFor(tex));
  });

  it("returns null when the pixels cannot be read, and caches the null", () => {
    vi.stubGlobal("OffscreenCanvas", ContextlessCanvas);
    const tex = canvasTexture(16, 16, "#ff0000");
    expect(mipChainFor(tex)).toBeNull();
    expect(mipChainFor(tex)).toBeNull(); // second call reads the cached null
  });

  it("returns null when reading the source pixels throws", () => {
    vi.stubGlobal("OffscreenCanvas", BrokenReadCanvas);
    expect(mipChainFor(canvasTexture(16, 16, "#ff0000"))).toBeNull();
  });

  it("skips reading a zero-sized source", () => {
    vi.stubGlobal("OffscreenCanvas", FakeCanvas);
    const tex = canvasTexture(0, 0, "#ff0000");
    const before = FakeCanvas.instances.length; // the drawable itself
    expect(mipChainFor(tex)).toBeNull();
    expect(FakeCanvas.instances.length).toBe(before); // no read canvas was created
  });
});

describe("createFramebuffer", () => {
  it("returns null for zero width", () => {
    expect(createFramebuffer(0, 100)).toBeNull();
  });

  it("returns null for zero height", () => {
    expect(createFramebuffer(100, 0)).toBeNull();
  });

  it("returns null when both dimensions are zero", () => {
    vi.stubGlobal("OffscreenCanvas", FakeCanvas);
    expect(createFramebuffer(0, 0)).toBeNull();
  });

  it("creates a framebuffer with pixels and a texture", () => {
    vi.stubGlobal("OffscreenCanvas", FakeCanvas);
    const fb = createFramebuffer(100, 100);
    expect(fb).not.toBeNull();
    expect(fb!.width).toBe(100);
    expect(fb!.height).toBe(100);
    expect(fb!.pixels).toBeInstanceOf(Uint32Array);
    expect(fb!.pixels.length).toBe(100 * 100);
    expect(fb!.texture).toBeInstanceOf(Texture);
    expect(fb!.texture.source?.width).toBe(100);
  });

  it("flush uploads drawn pixels to the texture's canvas", () => {
    vi.stubGlobal("OffscreenCanvas", FakeCanvas);
    const fb = createFramebuffer(4, 4)!;
    fb.pixels[0] = (255 | (255 << 16) | (255 << 24)) >>> 0; // magenta, RGBA little-endian
    fb.flush();
    const canvas = FakeCanvas.instances[0]!;
    expect(Array.from(canvas.pixels.subarray(0, 4))).toEqual([255, 0, 255, 255]);
  });

  it("returns null via the document-canvas fallback when OffscreenCanvas is missing", () => {
    vi.stubGlobal("OffscreenCanvas", undefined);
    // The fallback document canvas has no 2D context in happy-dom, so this must degrade to null.
    expect(createFramebuffer(10, 10)).toBeNull();
  });

  it("returns null when the canvas constructor throws", () => {
    vi.stubGlobal("OffscreenCanvas", ThrowingOffscreenCanvas);
    expect(createFramebuffer(10, 10)).toBeNull();
  });
});
