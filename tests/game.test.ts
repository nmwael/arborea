import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import type { ArboreaSnapshot } from "../src/main";
import { createGame } from "../src/main";

function loadIndexHtml() {
  document.body.innerHTML = readFileSync("index.html", "utf8");
}

describe("game (port of BDD Playwright scenarios)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("scenario 1: after start(), title screen is shown and world is not interactive", async () => {
    loadIndexHtml();
    const game = createGame(document.body);
    await game.start();
    const snap: ArboreaSnapshot = game.snapshot();
    expect(document.getElementById("title-screen")?.hidden).toBe(false);
    expect(snap.audio.unlocked).toBe(false);
    game.dispose();
  });

  it("scenario 2: pressing Enter starts the run", async () => {
    loadIndexHtml();
    const game = createGame(document.body);
    await game.start();
    game.keydown("enter");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const snap = game.snapshot();
    expect(snap.audio.unlocked).toBe(true);
    expect(snap.audio.score).toBe("intro");
    expect(document.getElementById("title-screen")?.hidden).toBe(true);
    game.dispose();
  });

  it("scenario 3: pressing w moves player one tile east", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    const before = game.snapshot();
    expect(before.x).toBeCloseTo(1.5, 5);
    expect(before.y).toBeCloseTo(1.5, 5);
    game.keydown("w");
    const after = game.snapshot();
    expect(after.x).toBeCloseTo(2.5, 5);
    expect(after.y).toBeCloseTo(1.5, 5);
    game.dispose();
  });

  it("scenario 4: pressing s moves one tile back west", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    game.keydown("w");
    game.keydown("s");
    const after = game.snapshot();
    expect(after.x).toBeCloseTo(1.5, 5);
    expect(after.y).toBeCloseTo(1.5, 5);
    game.dispose();
  });

  it("scenario 5: pressing arrowleft turns left", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    game.keydown("arrowleft");
    const after = game.snapshot();
    expect(after.dir).toBeCloseTo(-Math.PI / 4, 5);
    game.dispose();
  });

  it("scenario 6: pressing arrowright turns right", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    game.keydown("arrowright");
    const after = game.snapshot();
    expect(after.dir).toBeCloseTo(Math.PI / 4, 5);
    game.dispose();
  });

  it("scenario 7: pressing w repeatedly moves only one tile per press", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    game.keydown("w");
    game.keydown("w");
    game.keydown("w");
    const after = game.snapshot();
    expect(after.x).toBeCloseTo(2.5, 5);
    game.dispose();
  });

  it("scenario 8: walking toward the wretch stops before it", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    // Player starts at (1.5, 1.5) facing east; wretch at (4.5, 1.5).
    game.keydown("w");
    game.keydown("w");
    game.keydown("w");
    const after = game.snapshot();
    // Wretch at x=4.5, player should stop short of it.
    expect(after.x).toBeLessThan(4.4);
    game.dispose();
  });

  it("scenario 9: attacking adjacent wretch reduces hp below 30", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    // Move adjacent to wretch at (4.5, 1.5) from (1.5, 1.5).
    game.keydown("w");
    game.keydown("w");
    const snap = game.snapshot();
    const wretch = snap.enemies.find((e) => e.id === "saltwatch.wretch");
    expect(wretch).toBeDefined();
    game.keydown("enter");
    const hit = game.snapshot();
    const damaged = hit.enemies.find((e) => e.id === "saltwatch.wretch");
    expect(damaged?.hp).toBeLessThan(30);
    game.dispose();
  });

  it("scenario 10: keep attacking until wretch falls", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    game.keydown("w");
    game.keydown("w");
    // 30 hp, 10 damage per hit -> 3 hits to kill.
    game.keydown("enter");
    game.keydown("enter");
    game.keydown("enter");
    const after = game.snapshot();
    expect(after.sprites).not.toContain("saltwatch.wretch");
    game.dispose();
  });

  it("scenario 11: pack pickup on Saltglass", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    // Saltglass reagent at (3.5, 1.5), adjacent to start (1.5, 1.5).
    game.keydown("space");
    const after = game.snapshot();
    expect(after.pack.some((item) => item.name === "Saltglass")).toBe(true);
    expect(after.sprites).not.toContain("reagent.saltglass");
    expect(after.message).toBe("Picked up Saltglass.");
    game.dispose();
  });

  it("scenario 12: audio lock — first key press unlocks sound", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    const before = game.snapshot();
    expect(before.audio.unlocked).toBe(false);
    game.keydown("w");
    const after = game.snapshot();
    expect(after.audio.unlocked).toBe(true);
    game.dispose();
  });

  it("scenario 13: audio mute toggles sound state", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    game.keydown("n");
    let after = game.snapshot();
    expect(after.audio.muted).toBe(true);
    expect(document.getElementById("sound-state")?.textContent).toBe("off");
    game.keydown("n");
    after = game.snapshot();
    expect(after.audio.muted).toBe(false);
    expect(document.getElementById("sound-state")?.textContent).toBe("on");
    game.dispose();
  });

  it("scenario 14: HUD after start — party slot 1 active, compass E, area Saltwatch", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    const snap = game.snapshot();
    expect(snap.party[0].name).toBe("Wayfarer");
    expect(snap.party[0].hp).toBe(100);
    expect(snap.party[0].maxHp).toBe(100);
    expect(document.getElementById("compass-reading")?.textContent).toBe("E");
    expect(document.getElementById("area-name")?.textContent).toContain("Saltwatch");
    game.dispose();
  });
});
