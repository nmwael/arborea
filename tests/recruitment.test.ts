import { describe, expect, it } from "vitest";
import type { PartyMember } from "../src/content/slice";
import { PARTY } from "../src/content/slice";
import {
  COMPANIONS,
  companionPortraitUrl,
  firstEmptySlot,
  isRecruitable,
  nextAvailableCompanion,
  recruitCompanion,
} from "../src/gameplay/recruitment";

const companionIds = [
  "saltwatch.brannoc-tull",
  "saltwatch.edda-vane",
  "saltwatch.ospra-kell",
  "saltwatch.dain-harrow",
] as const;

// Fresh mutable party: slot 0 = Wayfarer player, slots 1-4 empty.
function freshParty(): PartyMember[] {
  return PARTY.map((member) => ({ ...member }));
}

// Fill slots 1..filled with filler characters that are not in COMPANIONS,
// so a known companion is "not already in party" even when the party is full.
function fullPartyWithFillers(): PartyMember[] {
  const party = freshParty();
  for (let slot = 1; slot < PARTY.length; slot++) {
    party[slot] = {
      characterId: `filler-${slot}`,
      name: `Filler ${slot}`,
      hp: 50,
      maxHp: 50,
      portraitSpriteId: `ui.portrait.filler-${slot}`,
      alive: true,
      effect: "none",
    };
  }
  return party;
}

// A party that holds every roster id: slots 1-4 filled through
// recruitCompanion until the party is full, then every remaining companion
// appended directly. A 5-slot party can only hold 4 companions, so the state
// "every known companion is recruited" (the only state where
// nextAvailableCompanion returns null) is reachable synthetically only;
// nextAvailableCompanion reads characterId from each member, so appended
// members count as recruited.
function partyWithWholeRoster(): PartyMember[] {
  const party = freshParty();
  for (const characterId of Object.keys(COMPANIONS)) {
    if (recruitCompanion(characterId, party) === null) break;
  }
  for (const def of Object.values(COMPANIONS)) {
    if (!party.some((member) => member.characterId === def.characterId)) {
      party.push(expectedMember(def));
    }
  }
  return party;
}

function expectedMember(def: (typeof COMPANIONS)[string]): PartyMember {
  return {
    characterId: def.characterId,
    name: def.name,
    hp: def.hp,
    maxHp: def.maxHp,
    portraitSpriteId: def.portraitSpriteId,
    canCastResonance: def.canCastResonance ?? false,
    alive: true,
    effect: "none",
  };
}

describe("COMPANIONS registry (full roster)", () => {
  it("exposes the full 40-companion roster, including the four Saltwatch companions", () => {
    const ids = Object.keys(COMPANIONS);
    // CNT-07: 4 Saltwatch companions + 36 wild-island companions.
    expect(ids).toHaveLength(40);
    for (const id of companionIds) {
      expect(ids, id).toContain(id);
    }
    // Saltwatch remains exactly the starting four; the rest are wild-island.
    const saltwatchIds = ids.filter((id) => id.startsWith("saltwatch."));
    expect(saltwatchIds).toEqual([...companionIds]);
    expect(ids.length - saltwatchIds.length).toBe(36);
    // Every entry is well formed and keyed by its own characterId.
    for (const [key, def] of Object.entries(COMPANIONS)) {
      expect(def.characterId, key).toBe(key);
      expect(def.name.length, key).toBeGreaterThan(0);
      expect(def.hp, key).toBeGreaterThan(0);
      expect(def.maxHp, key).toBe(def.hp);
      expect(def.portraitSpriteId.length, key).toBeGreaterThan(0);
    }
    // Every companion id resolves to a public portrait (slice.ts PORTRAIT_URLS).
    for (const id of ids) {
      expect(companionPortraitUrl(id), id).toBeDefined();
    }
  });

  it("brannoc-tull: Brannoc Tull, 100/100 hp", () => {
    expect(COMPANIONS["saltwatch.brannoc-tull"]).toEqual({
      characterId: "saltwatch.brannoc-tull",
      name: "Brannoc Tull",
      hp: 100,
      maxHp: 100,
      portraitSpriteId: "ui.portrait.brannoc-tull",
    });
  });

  it("edda-vane: Edda Vane, 80/80 hp", () => {
    expect(COMPANIONS["saltwatch.edda-vane"]).toEqual({
      characterId: "saltwatch.edda-vane",
      name: "Edda Vane",
      hp: 80,
      maxHp: 80,
      portraitSpriteId: "ui.portrait.edda-vane",
      canCastResonance: true,
    });
  });

  it("ospra-kell: Ospra Kell, 70/70 hp", () => {
    expect(COMPANIONS["saltwatch.ospra-kell"]).toEqual({
      characterId: "saltwatch.ospra-kell",
      name: "Ospra Kell",
      hp: 70,
      maxHp: 70,
      portraitSpriteId: "ui.portrait.ospra-kell",
      canCastResonance: true,
    });
  });

  it("dain-harrow: Dain Harrow, 110/110 hp", () => {
    expect(COMPANIONS["saltwatch.dain-harrow"]).toEqual({
      characterId: "saltwatch.dain-harrow",
      name: "Dain Harrow",
      hp: 110,
      maxHp: 110,
      portraitSpriteId: "ui.portrait.dain-harrow",
    });
  });
});

describe("firstEmptySlot", () => {
  it("returns slot 1 for a fresh party", () => {
    expect(firstEmptySlot(freshParty())).toBe(1);
  });

  it("returns the first empty slot after earlier slots are filled", () => {
    const party = freshParty();
    recruitCompanion("saltwatch.brannoc-tull", party);
    expect(firstEmptySlot(party)).toBe(2);
  });

  it("returns slot 4 when slots 1-3 are filled", () => {
    const party = freshParty();
    recruitCompanion("saltwatch.brannoc-tull", party);
    recruitCompanion("saltwatch.edda-vane", party);
    recruitCompanion("saltwatch.ospra-kell", party);
    expect(firstEmptySlot(party)).toBe(4);
  });

  it("returns -1 when slots 1-4 are all full", () => {
    expect(firstEmptySlot(fullPartyWithFillers())).toBe(-1);
  });

  it("never treats slot 0 (the player) as empty", () => {
    const party = fullPartyWithFillers();
    party[0] = { ...party[0], characterId: "" };
    expect(firstEmptySlot(party)).toBe(-1);
  });
});

describe("isRecruitable", () => {
  it("is true for a known companion not in the party with a free slot", () => {
    expect(isRecruitable("saltwatch.brannoc-tull", freshParty())).toBe(true);
  });

  it("is false for an unknown character id", () => {
    expect(isRecruitable("saltwatch.nobody", freshParty())).toBe(false);
    expect(isRecruitable("", freshParty())).toBe(false);
  });

  it("is false when the companion is already in the party", () => {
    const party = freshParty();
    recruitCompanion("saltwatch.brannoc-tull", party);
    expect(isRecruitable("saltwatch.brannoc-tull", party)).toBe(false);
  });

  it("is false when the party is full, even for a known companion", () => {
    expect(isRecruitable("saltwatch.brannoc-tull", fullPartyWithFillers())).toBe(false);
  });
});

describe("recruitCompanion", () => {
  it("fills the first empty slot and returns { slot, member }", () => {
    const party = freshParty();
    const def = COMPANIONS["saltwatch.brannoc-tull"];
    const result = recruitCompanion("saltwatch.brannoc-tull", party);

    expect(result).toEqual({ slot: 1, member: expectedMember(def) });
    expect(party[1]).toBe(result.member);
    expect(party[1].alive).toBe(true);
    expect(party[1].effect).toBe("none");
    // Other slots stay empty.
    expect(party[2].characterId).toBe("");
    expect(party[3].characterId).toBe("");
    expect(party[4].characterId).toBe("");
  });

  it("recruits into slot 4 when slots 1-3 are occupied", () => {
    const party = freshParty();
    recruitCompanion("saltwatch.brannoc-tull", party);
    recruitCompanion("saltwatch.edda-vane", party);
    recruitCompanion("saltwatch.ospra-kell", party);
    const def = COMPANIONS["saltwatch.dain-harrow"];
    const result = recruitCompanion("saltwatch.dain-harrow", party);

    expect(result).toEqual({ slot: 4, member: expectedMember(def) });
    expect(party[4]).toBe(result.member);
  });

  it("returns null and leaves the party unchanged for an unknown id", () => {
    const party = freshParty();
    const before = party.map((member) => ({ ...member }));
    expect(recruitCompanion("saltwatch.nobody", party)).toBeNull();
    expect(party).toEqual(before);
  });

  it("returns null and leaves the party unchanged when already recruited", () => {
    const party = freshParty();
    recruitCompanion("saltwatch.brannoc-tull", party);
    const before = party.map((member) => ({ ...member }));
    expect(recruitCompanion("saltwatch.brannoc-tull", party)).toBeNull();
    expect(party).toEqual(before);
  });

  it("returns null and leaves the party unchanged when the party is full", () => {
    const party = fullPartyWithFillers();
    const before = party.map((member) => ({ ...member }));
    expect(recruitCompanion("saltwatch.brannoc-tull", party)).toBeNull();
    expect(party).toEqual(before);
  });
});

describe("nextAvailableCompanion", () => {
  it("returns the first companion in roster order for a fresh party", () => {
    expect(nextAvailableCompanion(freshParty())).toBe("saltwatch.brannoc-tull");
  });

  it("skips already recruited companions", () => {
    const party = freshParty();
    recruitCompanion("saltwatch.brannoc-tull", party);
    expect(nextAvailableCompanion(party)).toBe("saltwatch.edda-vane");
  });

  it("walks past the full Saltwatch four into the wild-island roster", () => {
    const party = freshParty();
    for (const characterId of companionIds) {
      recruitCompanion(characterId, party);
    }
    // The party is full, but the 40-strong roster is not: the next available
    // is a known, unrecruited wild-island companion.
    expect(firstEmptySlot(party)).toBe(-1);
    const next = nextAvailableCompanion(party);
    expect(next).not.toBeNull();
    const recruited = new Set(party.map((member) => member.characterId));
    expect(recruited.has(next as string)).toBe(false);
    expect((next as string) in COMPANIONS).toBe(true);
  });

  it("returns null when every known companion is already recruited", () => {
    // A 5-slot party cannot hold all 40 companions, so the party is filled
    // through recruitCompanion and then completed with the whole roster.
    const party = partyWithWholeRoster();
    expect(firstEmptySlot(party)).toBe(-1);
    expect(nextAvailableCompanion(party)).toBeNull();
  });
});

describe("companionPortraitUrl", () => {
  it("resolves the public portrait URL for each Saltwatch companion", () => {
    expect(companionPortraitUrl("saltwatch.brannoc-tull")).toBe(
      "/portraits/brannoc-tull.png",
    );
    expect(companionPortraitUrl("saltwatch.edda-vane")).toBe(
      "/portraits/edda-vane.png",
    );
    expect(companionPortraitUrl("saltwatch.ospra-kell")).toBe(
      "/portraits/ospra-kell.png",
    );
    expect(companionPortraitUrl("saltwatch.dain-harrow")).toBe(
      "/portraits/dain-harrow.png",
    );
  });

  it("returns undefined for an unknown character id", () => {
    expect(companionPortraitUrl("saltwatch.nobody")).toBeUndefined();
    expect(companionPortraitUrl("")).toBeUndefined();
  });
});
