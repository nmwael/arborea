import { describe, expect, it } from "vitest";
import { assetUrl } from "../src/systems/assets";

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
});
