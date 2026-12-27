import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "fs";
import { createGame } from "../../src/main";

function loadIndexHtml() {
  document.body.innerHTML = readFileSync("index.html", "utf8");
}

// happy-dom returns `null` for canvas.getContext("2d"), which crashes
// resize() in src/main.ts during start(). Stub a minimal fake 2D context so
// the frame loop runs without throwing.
let getContextStub: ReturnType<typeof vi.spyOn> | null = null;

function stubCanvas2d() {
  let fillStyle: unknown = "";
  let imageSmoothingEnabled: unknown = true;
  const fakeCtx = {
    setTransform: () => undefined,
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    drawImage: () => undefined,
    fillRect: () => undefined,
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(v: unknown) {
      fillStyle = v;
    },
    get imageSmoothingEnabled() {
      return imageSmoothingEnabled;
    },
    set imageSmoothingEnabled(v: unknown) {
      imageSmoothingEnabled = v;
    },
  } as unknown as CanvasRenderingContext2D;
  getContextStub = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    ((type?: string | null) => {
      if (type === "2d" || type === null) return fakeCtx;
      return null;
    }) as any,
  );
}

function restoreCanvas2d() {
  if (getContextStub) {
    getContextStub.mockRestore();
    getContextStub = null;
  }
}

function stubAudioContext() {
  // @ts-ignore happy-dom has no AudioContext; provide a minimal fake
  window.AudioContext = class {
    state = "suspended";
    currentTime = 0;
    async resume() {
      this.state = "running";
    }
    async close() {
      this.state = "closed";
    }
    createOscillator() {
      return {
        type: "sine",
        frequency: { value: 440, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, cancelScheduledValues: () => undefined },
        connect: () => undefined,
        disconnect: () => undefined,
        start: () => undefined,
        stop: () => undefined,
      };
    }
    createGain() {
      return {
        connect: () => undefined,
        disconnect: () => undefined,
        gain: { value: 1, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, cancelScheduledValues: () => undefined },
      };
    }
    createBiquadFilter() {
      return { connect: () => undefined, disconnect: () => undefined };
    }
    createBufferSource() {
      return { connect: () => undefined, disconnect: () => undefined };
    }
    createBuffer() {
      return {
        length: 0,
        duration: 0,
        sampleRate: 44100,
        numberOfChannels: 1,
        copyToChannel: () => undefined,
        copyFromChannel: () => undefined,
        getChannelData: () => new Float32Array(0),
      };
    }
  };
}

function restoreAudioContext() {
  // @ts-ignore
  delete window.AudioContext;
}

describe("combat: every mob can be hit and takes its AI turn", () => {
  beforeEach(() => {
    stubCanvas2d();
    stubAudioContext();
  });

  afterEach(() => {
    restoreCanvas2d();
    restoreAudioContext();
    document.body.innerHTML = "";
  });

  it("attacking hits the nearest reachable mob, not just the first alive in the list", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    // Adjacent to the wretch at (4.5, 1.5).
    game.keydown("w");
    game.keydown("w");
    // 30 hp, 10 damage per hit -> kill the wretch so attack target selection
    // falls through to the next alive mob in the enemy list.
    game.keydown("enter");
    game.keydown("enter");
    game.keydown("enter");
    let after = game.snapshot();
    expect(after.sprites).not.toContain("saltwatch.wretch");
    expect(after.enemies.find((e) => e.id === "saltwatch.wretch")!.alive).toBe(false);

    // Walk from (3.5, 1.5) to (8.5, 18.5), adjacent to the brine-crawler at
    // (9.5, 18.5). Turns with arrowleft/arrowright, steps with w.
    const path = [
      "arrowright", "arrowright", "w",
      "arrowleft", "arrowleft", "w", "w", "w",
      "arrowright", "arrowright", "w", "w", "w", "w", "w", "w", "w", "w", "w",
      "arrowleft", "arrowleft", "w", "w",
      "arrowright", "arrowright", "w", "w", "w", "w", "w", "w", "w",
    ];
    for (const key of path) game.keydown(key);
    after = game.snapshot();
    expect(after.x).toBeCloseTo(8.5, 5);
    expect(after.y).toBeCloseTo(18.5, 5);

    // The brine-crawler is the nearest mob in reach (dist 1.0). Before the
    // fix attack() always targeted the first alive enemy in list order — the
    // drowned at (24.5, 11.5), far out of reach — so nothing was hit.
    game.keydown("enter");
    const hit = game.snapshot();
    const crawler = hit.enemies.find((e) => e.id === "saltwatch.brine-crawler");
    expect(crawler).toBeDefined();
    expect(crawler!.hp).toBeLessThan(20);
    expect(hit.message).toContain("Brine Crawler");
    game.dispose();
  });

  it("every mob keeps its AI turn when an earlier mob is in melee reach", () => {
    loadIndexHtml();
    const game = createGame(document.body);
    // Move adjacent to the wretch at (4.5, 1.5): it is now in melee reach.
    game.keydown("w");
    game.keydown("w");

    game.setElapsed(100);
    game.tick(0.05); // initialise per-enemy move/damage timers
    game.tick(5); // wretch is in reach -> it strikes and, before the fix,
    // breaks out of the enemy loop, skipping every mob defined after it.

    const after = game.snapshot();
    const drowned = after.enemies.find((e) => e.id === "saltwatch.drowned")!;
    const tideHusk = after.enemies.find((e) => e.id === "saltwatch.tide-husk")!;
    const brineCrawler = after.enemies.find((e) => e.id === "saltwatch.brine-crawler")!;
    // None of them may have moved toward the player while the wretch blocks
    // the loop; after the fix they each take one step on their move interval.
    expect(drowned.x).not.toBeCloseTo(24.5, 5);
    expect(drowned.y).not.toBeCloseTo(11.5, 5);
    expect(tideHusk.x).not.toBeCloseTo(42.5, 5);
    expect(brineCrawler.x).not.toBeCloseTo(9.5, 5);
    game.dispose();
  });
});
