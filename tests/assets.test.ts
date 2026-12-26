import { describe, expect, it } from "vitest";
import { abVariant, assetUrl } from "../src/systems/assets";

describe("assetUrl", () => {
  it("joins paths onto the root base", () => {
    expect(assetUrl("sprites/atlas.png", "/")).toBe("/sprites/atlas.png");
  });

  it("joins paths onto the GitHub Pages base without double slashes", () => {
    expect(assetUrl("sprites/atlas.png", "/arborea/")).toBe("/arborea/sprites/atlas.png");
    expect(assetUrl("/sprites/atlas.png", "/arborea/")).toBe("/arborea/sprites/atlas.png");
    expect(assetUrl("sprites/atlas.png", "/arborea")).toBe("/arborea/sprites/atlas.png");
  });

  it("preserves trailing slashes for directory bases", () => {
    expect(assetUrl("sprites/", "/arborea/")).toBe("/arborea/sprites/");
    expect(assetUrl("sprites/", "/")).toBe("/sprites/");
  });

  it("handles an empty base and full URL bases", () => {
    expect(assetUrl("sprites/atlas.png", "")).toBe("/sprites/atlas.png");
    expect(assetUrl("sprites/atlas.png", "https://cdn.example.com/arborea/")).toBe(
      "https://cdn.example.com/arborea/sprites/atlas.png",
    );
  });

  it("loads textures from the A/B set when ?ab=<name> is present", () => {
    expect(assetUrl("textures/saltwatch-wall.png", "/", "?ab=nodither")).toBe("/textures/ab/nodither/saltwatch-wall.png");
  });

  it("leaves non-texture assets and the default view alone", () => {
    expect(assetUrl("sprites/atlas.png", "/", "?ab=nodither")).toBe("/sprites/atlas.png");
    expect(assetUrl("textures/saltwatch-wall.png", "/", "")).toBe("/textures/saltwatch-wall.png");
  });

  it("ignores unsafe A/B names", () => {
    expect(abVariant("?ab=../x")).toBeNull();
    expect(abVariant("?ab=a b")).toBeNull();
    expect(abVariant("?ab=ok_1-b")).toBe("ok_1-b");
  });
});
