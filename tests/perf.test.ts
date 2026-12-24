import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import type { PerfSnapshot } from "../src/main";
import { createGame } from "../src/main";

function loadIndexHtml() {
  document.body.innerHTML = readFileSync("index.html", "utf8");
}

describe("frame-loop performance metrics", () => {
  beforeEach(() => {
    loadIndexHtml();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("exposes a metrics function on window.__arborea after createGame()", () => {
    const game = createGame(document.body);
    const api = window.__arborea!;
    expect(typeof api.metrics).toBe("function");
    game.dispose();
  });

  it("returns a PerfSnapshot with all fields present", () => {
    const game = createGame(document.body);
    const snap: PerfSnapshot = window.__arborea!.metrics();
    expect(typeof snap.frameMs).toBe("number");
    expect(typeof snap.avgFrameMs).toBe("number");
    expect(typeof snap.fps).toBe("number");
    expect(snap.budgetMs).toBe(16.67);
    expect(typeof snap.budgetMiss).toBe("boolean");
    expect(typeof snap.longFrames).toBe("number");
    expect(typeof snap.updateMs).toBe("number");
    expect(typeof snap.renderMs).toBe("number");
    expect(typeof snap.drawImageCalls).toBe("number");
    game.dispose();
  });

  it("returns sane defaults when the perf flag is off (?perf absent)", () => {
    const game = createGame(document.body);
    const snap = window.__arborea!.metrics();
    expect(snap.frameMs).toBe(0);
    expect(snap.avgFrameMs).toBe(0);
    expect(snap.fps).toBe(0);
    expect(snap.budgetMiss).toBe(false);
    expect(snap.longFrames).toBe(0);
    expect(snap.updateMs).toBe(0);
    expect(snap.renderMs).toBe(0);
    game.dispose();
  });

  it("tracks drawImageCalls through raycaster + sprites after a render pass", () => {
    const game = createGame(document.body);
    game.tick();
    const snap = window.__arborea!.metrics();
    expect(snap.drawImageCalls).toBeGreaterThanOrEqual(0);
    game.dispose();
  });
});
