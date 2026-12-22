export interface SaveSlot {
  version: number;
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

/** Version 1 of the save schema — increment when the format changes. */
const VERSION = 1;

/** Key under which the single save slot is stored. */
const KEY = "arborea-save";

/** Returns the saved slot if it exists and is valid, otherwise null. */
export function loadSave(): SaveSlot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const slot: SaveSlot = JSON.parse(raw);
    if (slot.version !== VERSION) {
      // Schema mismatch — treat as no save.
      return null;
    }
    return slot;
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