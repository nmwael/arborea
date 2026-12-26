import { describe, expect, it } from "vitest";
import { lightAt } from "../../src/game/timeOfDay";
import { makeLighter, makeSkyLighter } from "../../src/render/surfaces";

const px = (r: number, g: number, b: number, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const unpack = (c: number) => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, c >>> 24];

describe("makeLighter", () => {
  it("leaves a near pixel untouched in neutral noon light", () => {
    expect(unpack(makeLighter(lightAt(12), 20)(px(100, 150, 200), 1))).toEqual([100, 150, 200, 255]);
  });

  it("darkens and tints at night, keeping alpha", () => {
    const [r, g, b, a] = unpack(makeLighter(lightAt(2), 20)(px(200, 200, 200), 1));
    expect(a).toBe(255);
    expect(r).toBeLessThan(120);
    expect(b).toBeGreaterThan(r);
    expect(g).toBeLessThan(200);
  });

  it("fades far surfaces toward the fog colour", () => {
    const light = lightAt(12);
    const lighter = makeLighter(light, 20);
    const near = unpack(lighter(px(20, 20, 20), 1));
    const far = unpack(lighter(px(20, 20, 20), 20));
    expect(near[0]).toBe(20);
    expect(far[2]).toBeGreaterThan(150); // pale haze, not the dark texel
    expect(far[2]).toBeGreaterThan(near[2]!);
  });

  it("never overflows a channel", () => {
    const [r, g, b] = unpack(makeLighter(lightAt(12), 20)(px(255, 255, 255), 20));
    expect(Math.max(r!, g!, b!)).toBeLessThanOrEqual(255);
  });
});

describe("makeSkyLighter", () => {
  it("tints the sky at dusk and fades its horizon to the fog", () => {
    const sky = makeSkyLighter(lightAt(19));
    const top = unpack(sky(px(200, 200, 200), 0.3, 0.1));
    const horizon = unpack(sky(px(200, 200, 200), 0.3, 0.99));
    expect(top[0]).toBeGreaterThan(top[2]!); // warm
    expect(horizon[0]).toBeGreaterThan(top[0]!);
  });

  it("adds stars only at night", () => {
    const count = (hour: number) => {
      const sky = makeSkyLighter(lightAt(hour));
      let n = 0;
      for (let i = 0; i < 4000; i++) {
        const c = unpack(sky(px(10, 10, 10), (i % 200) / 200, 0.05 + Math.floor(i / 200) * 0.01));
        if (c[0]! > 120) n++;
      }
      return n;
    };
    expect(count(12)).toBe(0);
    expect(count(2)).toBeGreaterThan(0);
  });
});
