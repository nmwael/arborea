export interface SaveSlot {
  version: number;
  /**
   * GPL-11: the island this save is on — an island data id as used by the
   * island JSON loader (src/content/slice.ts). Empty when not recorded;
   * callers resolve the active island id from the content layer.
   */
  island: string;
  /**
   * GPL-11: per-island progression state keyed by island id — flags and
   * unlocks mirroring each island JSON's `state` block. Defaults to {} when
   * absent; malformed entries are dropped on load.
   */
  islandStates: Record<string, IslandStateSave>;
  x: number;
  y: number;
  dir: number;
  sprites: string[];
  pack: string[];
  discovered: number;
  hp: number;
  maxHp: number;
  elapsedSeconds: number;
}

/** Per-island progression state stored alongside the run (GPL-11). */
export interface IslandStateSave {
  flags: Record<string, boolean>;
  unlocks: string[];
}

/**
 * Version 3 of the save schema — increment when the format changes.
 * v2 added the per-island `island` field; v3 adds the per-island
 * `islandStates` map (GPL-11 per-island loading).
 */
const VERSION = 3;

/** Key under which the single save slot is stored. */
const KEY = "arborea-save";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normalizes a raw islandStates value: non-objects become {}; each island
 * entry must be an object, with boolean-only flags and string-only unlocks;
 * malformed entries are dropped.
 */
function normalizeIslandStates(raw: unknown): Record<string, IslandStateSave> {
  const out: Record<string, IslandStateSave> = {};
  if (!isPlainObject(raw)) return out;
  for (const [islandId, entry] of Object.entries(raw)) {
    if (!isPlainObject(entry)) continue;
    const rawFlags = entry.flags;
    const flags: Record<string, boolean> = {};
    if (isPlainObject(rawFlags)) {
      for (const [flag, value] of Object.entries(rawFlags)) {
        if (typeof value === "boolean") flags[flag] = value;
      }
    }
    const rawUnlocks = entry.unlocks;
    const unlocks: string[] = [];
    if (Array.isArray(rawUnlocks)) {
      for (const value of rawUnlocks) {
        if (typeof value === "string") unlocks.push(value);
      }
    }
    out[islandId] = { flags, unlocks };
  }
  return out;
}

/** Returns the saved slot if it exists and is valid, otherwise null. */
export function loadSave(): SaveSlot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const slot: SaveSlot = JSON.parse(raw);
    if (!isPlainObject(slot) || slot.version !== VERSION) {
      // Schema mismatch or corrupt shape — treat as no save.
      return null;
    }
    const data: SaveSlot = {
      version: VERSION,
      island: typeof slot.island === "string" ? slot.island : "",
      islandStates: normalizeIslandStates(slot.islandStates),
      x: typeof slot.x === "number" ? slot.x : 0,
      y: typeof slot.y === "number" ? slot.y : 0,
      dir: typeof slot.dir === "number" ? slot.dir : 0,
      sprites: Array.isArray(slot.sprites) ? slot.sprites : [],
      pack: Array.isArray(slot.pack) ? slot.pack : [],
      discovered: typeof slot.discovered === "number" ? slot.discovered : 0,
      hp: typeof slot.hp === "number" ? slot.hp : 0,
      maxHp: typeof slot.maxHp === "number" ? slot.maxHp : 0,
      elapsedSeconds: typeof slot.elapsedSeconds === "number" ? slot.elapsedSeconds : 0,
    };
    return data;
  } catch {
    // Corrupt or unexpected data — treat as no save.
    return null;
  }
}

/** Serializes the current run state into a SaveSlot and stores it. */
export function saveSlot(slot: Partial<SaveSlot>): void {
  try {
    const data: SaveSlot = {
      version: VERSION,
      island: slot.island ?? "",
      islandStates: slot.islandStates ?? {},
      x: slot.x ?? 0,
      y: slot.y ?? 0,
      dir: slot.dir ?? 0,
      sprites: slot.sprites ?? [],
      pack: slot.pack ?? [],
      discovered: slot.discovered ?? 0,
      hp: slot.hp ?? 0,
      maxHp: slot.maxHp ?? 0,
      elapsedSeconds: slot.elapsedSeconds ?? 0,
    };
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // localStorage unavailable (private browsing, quota exceeded); silently
    // drop the save — the title screen will hide Load.
  }
}

/** Clears the saved slot (used when a new run starts). */
export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // best-effort; ignore if storage is unavailable.
  }
}

/**
 * Returns the recorded progression state for an island, or null when there
 * is no save or the island has no recorded state.
 */
export function loadIslandState(islandId: string): IslandStateSave | null {
  const slot = loadSave();
  if (slot === null) return null;
  const state = slot.islandStates[islandId];
  return state === undefined ? null : state;
}

/**
 * Records the progression state for an island via read-modify-write,
 * preserving all other slot fields. Creates a loadable slot when none exists.
 */
export function saveIslandState(islandId: string, state: IslandStateSave): void {
  const existing = loadSave();
  const islandStates: Record<string, IslandStateSave> = {
    ...(existing?.islandStates ?? {}),
    [islandId]: state,
  };
  saveSlot({
    ...(existing ?? {}),
    islandStates,
  });
}