export type ResonanceState = "idle" | "casting" | "complete";

export interface ResonanceSpell {
  readonly id: string;
  readonly name: string;
  readonly castTimeSeconds: number;
  readonly damage: number;
  readonly range: number;
}

export interface ResonanceResult {
  readonly spell: ResonanceSpell;
  readonly state: "complete";
  readonly damage: number;
  readonly range: number;
}

export interface Resonance {
  readonly state: ResonanceState;
  readonly currentSpellId: string;
  readonly spellbook: Readonly<Record<string, ResonanceSpell>>;
  selectSpell(spellId: string): boolean;
  cycleSpell(direction: number): void;
  onCastComplete(callback: (result: ResonanceResult) => void): void;
  startCast(spellId?: string): void;
  update(deltaSeconds: number): ResonanceResult | null;
  cancel(): void;
  getSpell(spellId: string): ResonanceSpell | undefined;
}

const BOLT: ResonanceSpell = {
  id: "bolt",
  name: "Resonance Bolt",
  castTimeSeconds: 1.0,
  damage: 6,
  range: 6,
};

const BLAST: ResonanceSpell = {
  id: "blast",
  name: "Resonance Blast",
  castTimeSeconds: 1.5,
  damage: 12,
  range: 4,
};

const SPELLBOOK: Readonly<Record<string, ResonanceSpell>> = {
  bolt: BOLT,
  blast: BLAST,
} as const;

export function createResonance(): Resonance {
  let state: ResonanceState = "idle";
  let elapsedSeconds = 0;
  let current: ResonanceSpell | undefined;
  let onCastCompleteCallback: ((result: ResonanceResult) => void) | undefined;

  return {
    get state(): ResonanceState {
      return state;
    },
    get currentSpellId(): string {
      return current?.id ?? "bolt";
    },
    get spellbook(): Readonly<Record<string, ResonanceSpell>> {
      return SPELLBOOK;
    },
    selectSpell(spellId: string): boolean {
      const spell = SPELLBOOK[spellId];
      if (!spell) return false;
      current = spell;
      return true;
    },
    cycleSpell(direction: number): void {
      const keys = Object.keys(SPELLBOOK);
      const index = current ? keys.indexOf(current.id) : -1;
      if (index === -1) {
        // No spell selected yet: pick the first spell in spellbook order.
        current = SPELLBOOK[keys[0]];
        return;
      }
      const next =
        ((index + direction) % keys.length + keys.length) % keys.length;
      current = SPELLBOOK[keys[next]];
    },
    onCastComplete(callback: (result: ResonanceResult) => void): void {
      onCastCompleteCallback = callback;
    },
    startCast(spellId?: string): void {
      if (state !== "idle") return;
      if (spellId !== undefined) {
        if (!this.selectSpell(spellId)) return;
      } else if (current === undefined) {
        current = SPELLBOOK.bolt;
      }
      state = "casting";
      elapsedSeconds = 0;
    },
    update(deltaSeconds: number): ResonanceResult | null {
      if (state !== "casting") return null;
      const spell = current!;
      elapsedSeconds += deltaSeconds;
      if (elapsedSeconds >= spell.castTimeSeconds) {
        state = "complete";
        const result: ResonanceResult = {
          spell,
          state: "complete",
          damage: spell.damage,
          range: spell.range,
        };
        if (onCastCompleteCallback) onCastCompleteCallback(result);
        return result;
      }
      return null;
    },
    cancel(): void {
      if (state !== "casting") return;
      state = "idle";
      elapsedSeconds = 0;
    },
    getSpell(spellId: string): ResonanceSpell | undefined {
      return SPELLBOOK[spellId];
    },
  };
}
