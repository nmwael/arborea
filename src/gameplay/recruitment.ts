import type { PartyMember } from "../content/slice";
import { PARTY_SLOTS, portraitUrl } from "../content/slice";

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
// portraitUrl(). Only companions native to the current starting island
// (Saltwatch) are listed; more islands can be added as they unlock.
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

/** Returns the index of the first empty party slot (slots 1..PARTY_SLOTS-1),
 *  or -1 when the party is full. Slot 0 is the player and is never empty. */
export function firstEmptySlot(party: readonly PartyMember[]): number {
  for (let slot = 1; slot < PARTY_SLOTS; slot++) {
    if (party[slot].characterId === "") return slot;
  }
  return -1;
}

/** True when the companion is known, not already in the party, and a slot is free. */
export function isRecruitable(characterId: string, party: readonly PartyMember[]): boolean {
  if (!(characterId in COMPANIONS)) return false;
  if (party.some((member) => member.characterId === characterId)) return false;
  return firstEmptySlot(party) >= 0;
}

/** Recruits a companion into the first empty party slot.
 *  Returns { slot, member } on success, or null when the companion cannot be
 *  recruited (unknown, already in party, or party full). */
export function recruitCompanion(
  characterId: string,
  party: PartyMember[],
): { slot: number; member: PartyMember } | null {
  if (!isRecruitable(characterId, party)) return null;
  const def = COMPANIONS[characterId];
  const slot = firstEmptySlot(party);
  if (slot < 0) return null;
  const member: PartyMember = {
    characterId: def.characterId,
    name: def.name,
    hp: def.hp,
    maxHp: def.maxHp,
    portraitSpriteId: def.portraitSpriteId,
    canCastResonance: def.canCastResonance ?? false,
    alive: true,
    effect: "none",
  };
  party[slot] = member;
  return { slot, member };
}

/** Returns the next companion from the roster that is not yet in the party,
 *  or null when every known companion is already recruited. */
export function nextAvailableCompanion(party: readonly PartyMember[]): string | null {
  for (const characterId of Object.keys(COMPANIONS)) {
    if (!party.some((member) => member.characterId === characterId)) return characterId;
  }
  return null;
}

/** Resolves the public portrait URL for a companion, if one exists. */
export function companionPortraitUrl(characterId: string): string | undefined {
  return portraitUrl(characterId);
}
