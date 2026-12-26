import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAtlasManifest, resolveFrame } from "../src/render/spriteAtlas";

const raw = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/sprites/atlas.json"), "utf8"),
) as unknown;

describe("sprite atlas manifest", () => {
  const manifest = parseAtlasManifest(raw);

  it("declares the first slice sprites and UI frames", () => {
    expect(Object.keys(manifest.sprites)).toEqual(
      expect.arrayContaining([
        "saltwatch.wretch",
        "reagent.saltglass",
        "prop.bell-stump",
        "ui.portrait.wayfarer",
        "ui.glyph.interact",
        "ui.glyph.first-aid",
        "ui.glyph.map",
        "ui.glyph.pack",
      ]),
    );
  });

  it("references only frames that exist inside the atlas bounds", () => {
    for (const [spriteId, def] of Object.entries(manifest.sprites)) {
      for (const anim of Object.values(def.anims)) {
        expect(anim.frames.length, spriteId).toBeGreaterThan(0);
        for (const frameName of anim.frames) {
          const frame = manifest.frames[frameName];
          expect(frame, `${spriteId} -> ${frameName}`).toBeDefined();
          expect(frame.x).toBeGreaterThanOrEqual(0);
          expect(frame.y).toBeGreaterThanOrEqual(0);
          expect(frame.x + frame.w).toBeLessThanOrEqual(manifest.size.w);
          expect(frame.y + frame.h).toBeLessThanOrEqual(manifest.size.h);
        }
      }
    }
  });

  it("keeps the slice dimensions from the art brief", () => {
    const wretch = manifest.frames["saltwatch.wretch#0"];
    const saltglass = manifest.frames["reagent.saltglass#0"];
    const prop = manifest.frames["prop.bell-stump#0"];
    const portrait = manifest.frames["ui.portrait.wayfarer#0"];
    expect([wretch.w, wretch.h]).toEqual([200, 200]);
    expect([saltglass.w, saltglass.h]).toEqual([32, 32]);
    expect([prop.w, prop.h]).toEqual([64, 64]);
    expect([portrait.w, portrait.h]).toEqual([64, 64]);
    expect(manifest.sprites["saltwatch.wretch"].heightTiles).toBe(1);
    expect(manifest.sprites["reagent.saltglass"].heightTiles).toBeLessThan(0.5);
  });

  it("resolves looping animation frames by time and phase", () => {
    const atlas = { ...manifest, image: {} as CanvasImageSource };
    expect(resolveFrame(atlas, "saltwatch.wretch", "idle", 0)).toEqual(
      manifest.frames["saltwatch.wretch#0"],
    );
    expect(resolveFrame(atlas, "saltwatch.wretch", "idle", 0.6)).toEqual(
      manifest.frames["saltwatch.wretch#1"],
    );
    expect(resolveFrame(atlas, "saltwatch.wretch", "idle", 1.1)).toEqual(
      manifest.frames["saltwatch.wretch#0"],
    );
    expect(resolveFrame(atlas, "missing.sprite", "idle", 0)).toBeNull();
  });
});
