import { beforeEach, describe, expect, it } from "vitest";
import {
  clearSave,
  loadIslandState,
  loadSave,
  saveIslandState,
  saveSlot,
  type IslandStateSave,
  type SaveSlot,
} from "./save";

// GPL-11: the save schema must carry per-island progression state (flags and
// unlocks, mirroring each island JSON's `state` block) through a versioned
// localStorage schema. Colocated test: vitest includes src/**/*.test.ts.

const KEY = "arborea-save";

function storePayload(payload: unknown): void {
  localStorage.setItem(KEY, JSON.stringify(payload));
}

function storedPayload(): unknown {
  const raw = localStorage.getItem(KEY);
  return raw === null ? null : JSON.parse(raw);
}

function sampleState(): IslandStateSave {
  return { flags: { beaconLit: true, gateOpen: false }, unlocks: ["dock-key", "ward-stone"] };
}

beforeEach(() => {
  localStorage.clear();
});

describe("save schema versioning", () => {
  it("treats a version-mismatched slot as no save", () => {
    storePayload({ version: 1, x: 2, y: 3 });
    storePayload({ version: 2, island: "islealpha" });
    expect(loadSave()).toBeNull();
  });

  it("treats corrupt JSON as no save", () => {
    localStorage.setItem(KEY, "{not json");
    expect(loadSave()).toBeNull();
  });

  it("round-trips a full slot including per-island state", () => {
    saveSlot({
      island: "islebeta",
      islandStates: { islebeta: sampleState() },
      x: 4,
      y: 5,
      dir: 1.5,
      sprites: ["islebeta.oak"],
      pack: ["herb", "lantern"],
      discovered: 12,
      hp: 80,
      maxHp: 100,
      elapsedSeconds: 42,
    });
    const slot = loadSave();
    expect(slot).not.toBeNull();
    expect(slot!.version).toBe(3);
    expect(slot!.island).toBe("islebeta");
    expect(slot!.islandStates.islebeta).toEqual(sampleState());
    expect(slot!.x).toBe(4);
    expect(slot!.elapsedSeconds).toBe(42);
  });

  it("defaults islandStates to an empty record when the stored slot omits it", () => {
    storePayload({ version: 3, island: "islegamma", x: 1, y: 1 });
    const slot = loadSave();
    expect(slot).not.toBeNull();
    expect(slot!.islandStates).toEqual({});
  });

  it("clearSave removes the slot", () => {
    saveSlot({ island: "bonegate" });
    clearSave();
    expect(loadSave()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe("per-island state read/write", () => {
  it("loadIslandState returns null when there is no save", () => {
    expect(loadIslandState("islealpha")).toBeNull();
  });

  it("loadIslandState returns null for an island without recorded state", () => {
    saveSlot({ island: "islealpha", islandStates: { islegamma: sampleState() } });
    expect(loadIslandState("islealpha")).toBeNull();
    expect(loadIslandState("islegamma")).toEqual(sampleState());
  });

  it("saveIslandState writes state into an existing slot and preserves other fields", () => {
    saveSlot({
      island: "mournhaven",
      x: 7,
      y: 8,
      hp: 55,
      maxHp: 100,
      pack: ["lantern"],
      islandStates: { mournhaven: { flags: {}, unlocks: [] } },
    });
    saveIslandState("mournhaven", { flags: { bellRinged: true }, unlocks: ["crypt-key"] });
    const slot = loadSave();
    expect(slot).not.toBeNull();
    expect(slot!.islandStates.mournhaven).toEqual({
      flags: { bellRinged: true },
      unlocks: ["crypt-key"],
    });
    // Untouched fields survive the read-modify-write.
    expect(slot!.island).toBe("mournhaven");
    expect(slot!.x).toBe(7);
    expect(slot!.hp).toBe(55);
    expect(slot!.pack).toEqual(["lantern"]);
  });

  it("saveIslandState keeps state for other islands", () => {
    saveSlot({
      island: "lumenfall",
      islandStates: {
        lumenfall: { flags: { lampLit: true }, unlocks: [] },
        briarwick: sampleState(),
      },
    });
    saveIslandState("lumenfall", { flags: { lampLit: false }, unlocks: ["archive-seal"] });
    const slot = loadSave();
    expect(slot!.islandStates.lumenfall).toEqual({
      flags: { lampLit: false },
      unlocks: ["archive-seal"],
    });
    expect(slot!.islandStates.briarwick).toEqual(sampleState());
  });

  it("saveIslandState creates a loadable slot when none exists", () => {
    saveIslandState("highmarch", sampleState());
    const slot = loadSave();
    expect(slot).not.toBeNull();
    expect(slot!.islandStates.highmarch).toEqual(sampleState());
    expect(loadIslandState("highmarch")).toEqual(sampleState());
  });

  it("normalizes malformed island state entries on load", () => {
    storePayload({
      version: 3,
      island: "glassharbor",
      islandStates: {
        glassharbor: {
          flags: { good: true, bad: "yes", alsoBad: 3 },
          unlocks: ["keep", 7, null],
        },
        stillmere: "not an object",
        highmarch: null,
      },
    });
    const slot = loadSave();
    expect(slot).not.toBeNull();
    expect(slot!.islandStates.glassharbor).toEqual({
      flags: { good: true },
      unlocks: ["keep"],
    });
    expect(Object.keys(slot!.islandStates)).toEqual(["glassharbor"]);
  });

  it("normalizes malformed islandStates containers on load", () => {
    storePayload({ version: 3, island: "islealpha", islandStates: "nope" });
    expect(loadSave()!.islandStates).toEqual({});
    storePayload({ version: 3, island: "islealpha", islandStates: [1, 2] });
    expect(loadSave()!.islandStates).toEqual({});
  });

  it("persists state written through saveIslandState across a fresh load", () => {
    saveIslandState("briarwick", { flags: { thornsCleared: true }, unlocks: ["grove-gate"] });
    // Simulate a page reload: the module reads straight from localStorage.
    const reloaded: SaveSlot | null = loadSave();
    expect(reloaded!.islandStates.briarwick).toEqual({
      flags: { thornsCleared: true },
      unlocks: ["grove-gate"],
    });
    expect(storedPayload()).toMatchObject({
      version: 3,
      islandStates: { briarwick: { flags: { thornsCleared: true } } },
    });
  });
});
