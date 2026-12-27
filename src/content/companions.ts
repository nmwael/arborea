export interface CompanionDef {
  characterId: string;
  name: string;
  hp: number;
  maxHp: number;
  portraitSpriteId: string;
  canCastResonance?: boolean;
}

// Companion data keyed by characterId. Name/hp/portraitSpriteId live here;
// the public portrait URL is resolved from slice.ts PORTRAIT_URLS via
// portraitUrl(). Only companions native to the starting island (Saltwatch)
// are listed here; more islands can be added as they unlock.
export const COMPANIONS: Readonly<Record<string, CompanionDef>> = {
  "saltwatch.brannoc-tull": {
    characterId: "saltwatch.brannoc-tull",
    name: "Brannoc Tull",
    hp: 100,
    maxHp: 100,
    portraitSpriteId: "ui.portrait.brannoc-tull",
  },
  "saltwatch.edda-vane": {
    characterId: "saltwatch.edda-vane",
    name: "Edda Vane",
    hp: 80,
    maxHp: 80,
    portraitSpriteId: "ui.portrait.edda-vane",
    canCastResonance: true,
  },
  "saltwatch.ospra-kell": {
    characterId: "saltwatch.ospra-kell",
    name: "Ospra Kell",
    hp: 70,
    maxHp: 70,
    portraitSpriteId: "ui.portrait.ospra-kell",
    canCastResonance: true,
  },
  "saltwatch.dain-harrow": {
    characterId: "saltwatch.dain-harrow",
    name: "Dain Harrow",
    hp: 110,
    maxHp: 110,
    portraitSpriteId: "ui.portrait.dain-harrow",
  },
} as const;
