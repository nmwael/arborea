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
  readonly spellbook: Readonly<Record<string, ResonanceSpell>>;
  startCast(spellId: string): void;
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

const SPELLBOOK: Readonly<Record<string, ResonanceSpell>> = {
  bolt: BOLT,
} as const;

export function createResonance(): Resonance {
  let state: ResonanceState = "idle";
  let elapsedSeconds = 0;
  let current: ResonanceSpell | undefined;

  return {
    get state(): ResonanceState {
      return state;
    },
    get spellbook(): Readonly<Record<string, ResonanceSpell>> {
      return SPELLBOOK;
    },
    startCast(spellId: string): void {
      if (state !== "idle") return;
      const spell = SPELLBOOK[spellId];
      if (!spell) return;
      state = "casting";
      elapsedSeconds = 0;
      current = spell;
    },
    update(deltaSeconds: number): ResonanceResult | null {
      if (state !== "casting") return null;
      elapsedSeconds += deltaSeconds;
      if (elapsedSeconds >= current!.castTimeSeconds) {
        const spell = current!;
        state = "complete";
        current = undefined;
        return {
          spell,
          state: "complete",
          damage: spell.damage,
          range: spell.range,
        };
      }
      return null;
    },
    cancel(): void {
      if (state !== "casting") return;
      state = "idle";
      elapsedSeconds = 0;
      current = undefined;
    },
    getSpell(spellId: string): ResonanceSpell | undefined {
      return SPELLBOOK[spellId];
    },
  };
}
