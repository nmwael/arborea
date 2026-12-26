import { describe, expect, it } from "vitest";
import { SKY_ELEVATION, skyRow } from "../../src/render/surfaces";

describe("skyRow", () => {
  const fov = Math.PI / 3;
  it("is the horizon (bottom of the panorama) at the screen centre line", () => {
    expect(skyRow(300, 1000, 600, fov)).toBeCloseTo(1, 6);
  });
  it("climbs toward the zenith by elevation angle, not by screen fraction", () => {
    const top = skyRow(0, 1000, 600, fov);
    expect(top).toBeLessThan(1);
    expect(top).toBeGreaterThan(0.5); // a level view only sees the lower band of the panorama
    const f = 500 / Math.tan(fov / 2);
    expect(1 - top).toBeCloseTo(Math.atan(300 / f) / SKY_ELEVATION, 6);
  });
  it("clamps above the panorama and below the horizon", () => {
    expect(skyRow(-1e6, 1000, 600, fov)).toBe(0);
    expect(skyRow(1e6, 1000, 600, fov)).toBe(1);
  });
});
