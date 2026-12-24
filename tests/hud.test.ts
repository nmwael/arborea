import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { createHud } from "../src/ui/hud";

function loadIndexHtml() {
  document.body.innerHTML = readFileSync("index.html", "utf8");
}

describe("HudController.setPortraitImage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("creates a portrait element in party strip slot 1 (slot > 0 branch)", () => {
    loadIndexHtml();
    const hud = createHud();

    const slot1 = document.querySelector<HTMLElement>('.party-slot[data-slot="1"]');
    expect(slot1).not.toBeNull();
    expect(slot1?.querySelector(".portrait")).toBeNull();

    hud.setPortraitImage("test-portrait", "data:image/png;base64,xxx", 1);

    const portrait = slot1?.querySelector<HTMLElement>(".portrait");
    expect(portrait).not.toBeNull();
    expect(portrait?.className).toBe("portrait");
    expect(portrait?.style.backgroundImage).toContain("data:image/png;base64,xxx");
    expect(portrait?.style.backgroundSize).toBe("cover");
  });
});
