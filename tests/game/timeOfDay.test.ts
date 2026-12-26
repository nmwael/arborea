import { describe, expect, it } from "vitest";
import {
  billboardTint,
  clockOptions,
  formatClock,
  hourAt,
  lightAt,
  lightChanged,
  MIN_BRIGHTNESS,
  wrapHour,
} from "../../src/game/timeOfDay";

describe("lightAt", () => {
  it("is neutral at noon", () => {
    const l = lightAt(12);
    expect(l.brightness).toBe(1);
    expect(l.tint).toEqual([1, 1, 1]);
    expect(l.skyTint).toEqual([1, 1, 1]);
    expect(l.stars).toBe(0);
  });

  it("is dark, cool and starry at night but never below the readability floor", () => {
    for (const h of [0, 2, 4.9, 22.5, 23.9]) {
      const l = lightAt(h);
      expect(l.brightness).toBeGreaterThanOrEqual(MIN_BRIGHTNESS - 1e-9);
      expect(l.brightness).toBeLessThan(0.5);
      expect(l.tint[2]).toBeGreaterThan(l.tint[0]);
      expect(l.stars).toBeGreaterThan(0.9);
    }
  });

  it("is warm at dawn and dusk", () => {
    for (const h of [6.5, 19]) {
      const l = lightAt(h);
      expect(l.tint[0]).toBeGreaterThan(l.tint[2]);
      expect(l.fog[0]).toBeGreaterThan(l.fog[2]);
    }
  });

  it("changes smoothly: no jump larger than 0.05 brightness per 6 game minutes", () => {
    for (let m = 0; m < 24 * 60; m += 6) {
      const a = lightAt(m / 60);
      const b = lightAt((m + 6) / 60);
      expect(Math.abs(a.brightness - b.brightness)).toBeLessThan(0.05);
    }
  });

  it("wraps around midnight", () => {
    expect(lightAt(24).brightness).toBeCloseTo(lightAt(0).brightness, 9);
    expect(lightAt(36).tint).toEqual(lightAt(12).tint);
    expect(lightAt(-12).brightness).toBeCloseTo(1, 9);
  });
});

describe("clock", () => {
  const run = { frozenHour: null, startHour: 8, dayLengthSeconds: 720 };

  it("starts at the start hour and runs 24 game hours per day length", () => {
    expect(hourAt(0, run)).toBe(8);
    expect(hourAt(360, run)).toBeCloseTo(20, 9);
    expect(hourAt(720, run)).toBeCloseTo(8, 9);
    expect(hourAt(720 * 3 + 180, run)).toBeCloseTo(14, 9);
  });

  it("stays put when frozen", () => {
    expect(hourAt(9999, { ...run, frozenHour: 3 })).toBe(3);
  });

  it("formats HH:MM", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(8.5)).toBe("08:30");
    expect(formatClock(23.999)).toBe("23:59");
    expect(formatClock(25)).toBe("01:00");
  });

  it("wraps hours", () => {
    expect(wrapHour(-1)).toBe(23);
    expect(wrapHour(49)).toBe(1);
  });
});

describe("clockOptions", () => {
  it("runs by default and freezes at noon when automated", () => {
    expect(clockOptions("", false).frozenHour).toBeNull();
    expect(clockOptions("", true).frozenHour).toBe(12);
  });

  it("?time=<hour> freezes there, ?time=auto runs even when automated", () => {
    expect(clockOptions("?time=21.5", false).frozenHour).toBe(21.5);
    expect(clockOptions("?time=27", true).frozenHour).toBe(3);
    expect(clockOptions("?time=auto", true).frozenHour).toBeNull();
  });

  it("ignores junk", () => {
    expect(clockOptions("?time=banana", false).frozenHour).toBeNull();
    expect(clockOptions("?time=", true).frozenHour).toBe(12);
  });
});

describe("billboardTint and lightChanged", () => {
  it("is white at noon and keeps mobs readable at night", () => {
    expect(billboardTint(lightAt(12))).toBe(0xffffff);
    const night = billboardTint(lightAt(2));
    const blue = night & 0xff;
    const red = night >> 16;
    expect(blue).toBeGreaterThan(red);
    expect(blue).toBeGreaterThan(80);
  });

  it("reports a change only when the light moved", () => {
    const a = lightAt(12);
    expect(lightChanged(null, a)).toBe(true);
    expect(lightChanged(a, lightAt(12))).toBe(false);
    expect(lightChanged(a, lightAt(15))).toBe(true);
    expect(lightChanged(lightAt(2), lightAt(2.01))).toBe(false);
    expect(lightChanged(lightAt(6.5), lightAt(6.6))).toBe(true);
  });
});
