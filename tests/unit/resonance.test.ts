import { describe, it, expect } from "vitest";
import { createResonance, type ResonanceResult } from "../../src/gameplay/resonance";

describe("createResonance", () => {
  it("startCast('bolt') enters casting state; progress starts at 0; spell is bolt", () => {
    const resonance = createResonance();

    expect(resonance.state).toBe("idle");

    resonance.startCast("bolt");

    expect(resonance.state).toBe("casting");
    // Progress 0: a 0.5s tick does not complete a 1s cast.
    expect(resonance.update(0.5)).toBeNull();
    expect(resonance.state).toBe("casting");
  });

  it("startCast('bolt') while casting is a no-op and returns nothing", () => {
    const resonance = createResonance();

    resonance.startCast("bolt");
    resonance.startCast("bolt");

    expect(resonance.state).toBe("casting");
    // Cast was not restarted: 0.6s more still does not complete a 1s cast.
    expect(resonance.update(0.6)).toBeNull();
    expect(resonance.state).toBe("casting");
  });

  it("startCast('nonexistent') stays idle", () => {
    const resonance = createResonance();

    resonance.startCast("nonexistent");

    expect(resonance.state).toBe("idle");
    expect(resonance.update(1)).toBeNull();
  });

  it("update(0.5) ticks a 1s cast without completing", () => {
    const resonance = createResonance();

    resonance.startCast("bolt");

    expect(resonance.update(0.5)).toBeNull();
    expect(resonance.state).toBe("casting");
  });

  it("update(0.5) again completes the cast and returns a damage result", () => {
    const resonance = createResonance();

    resonance.startCast("bolt");
    expect(resonance.update(0.5)).toBeNull();

    const result = resonance.update(0.5);

    expect(result).not.toBeNull();
    expect(result!.spell).toEqual({
      id: "bolt",
      name: "Resonance Bolt",
      castTimeSeconds: 1,
      damage: 6,
      range: 6,
    });
    expect(result!.state).toBe("complete");
    expect(result!.damage).toBe(6);
    expect(result!.range).toBe(6);
    expect(resonance.state).toBe("complete");
  });

  it("cancel() while casting returns to idle; subsequent update returns null", () => {
    const resonance = createResonance();

    resonance.startCast("bolt");
    expect(resonance.state).toBe("casting");

    resonance.cancel();

    expect(resonance.state).toBe("idle");
    expect(resonance.update(0.5)).toBeNull();
    expect(resonance.state).toBe("idle");
  });

  it("update() while idle returns null and stays idle", () => {
    const resonance = createResonance();

    expect(resonance.update(0)).toBeNull();
    expect(resonance.state).toBe("idle");

    expect(resonance.update(0.5)).toBeNull();
    expect(resonance.state).toBe("idle");
  });

  it("getSpell('bolt') returns the bolt spell; getSpell('nope') returns undefined", () => {
    const resonance = createResonance();

    expect(resonance.getSpell("bolt")).toEqual({
      id: "bolt",
      name: "Resonance Bolt",
      castTimeSeconds: 1,
      damage: 6,
      range: 6,
    });
    expect(resonance.getSpell("nope")).toBeUndefined();
  });

  it("selectSpell('blast') returns true, sets currentSpellId to 'blast', and getSpell('blast') returns the blast spell", () => {
    const resonance = createResonance();

    expect(resonance.selectSpell("blast")).toBe(true);
    expect(resonance.currentSpellId).toBe("blast");

    expect(resonance.getSpell("blast")).toEqual({
      id: "blast",
      name: "Resonance Blast",
      castTimeSeconds: 1.5,
      damage: 12,
      range: 4,
    });
  });

  it("selectSpell('nope') returns false and leaves currentSpellId unchanged", () => {
    const resonance = createResonance();

    expect(resonance.selectSpell("nope")).toBe(false);
    expect(resonance.currentSpellId).toBe("bolt");
    expect(resonance.getSpell("nope")).toBeUndefined();
  });

  it("cycleSpell(1) cycles bolt -> blast -> bolt", () => {
    const resonance = createResonance();

    // No spell is selected yet: cycleSpell(1) picks the first spell in spellbook order.
    expect(resonance.currentSpellId).toBe("bolt");

    resonance.cycleSpell(1);
    expect(resonance.currentSpellId).toBe("bolt");

    resonance.cycleSpell(1);
    expect(resonance.currentSpellId).toBe("blast");

    resonance.cycleSpell(1);
    expect(resonance.currentSpellId).toBe("bolt");
  });

  it("cycleSpell(-1) cycles bolt -> blast", () => {
    const resonance = createResonance();

    resonance.selectSpell("bolt");
    expect(resonance.currentSpellId).toBe("bolt");

    resonance.cycleSpell(-1);
    expect(resonance.currentSpellId).toBe("blast");
  });

  it("onCastComplete callback is called when the cast completes and receives the result", () => {
    const resonance = createResonance();
    const results: ResonanceResult[] = [];

    resonance.onCastComplete((result) => {
      results.push(result);
    });

    resonance.startCast("bolt");

    expect(resonance.update(0.5)).toBeNull();
    expect(results).toEqual([]);

    const result = resonance.update(0.5);
    expect(result).not.toBeNull();
    expect(results).toHaveLength(1);
    expect(results[0]).toBe(result);
    expect(results[0]!.spell.id).toBe("bolt");
    expect(results[0]!.damage).toBe(6);
    expect(results[0]!.range).toBe(6);
  });

  it("startCast() with no argument uses currentSpellId", () => {
    const resonance = createResonance();

    expect(resonance.selectSpell("blast")).toBe(true);
    expect(resonance.currentSpellId).toBe("blast");

    resonance.startCast();
    expect(resonance.state).toBe("casting");

    // Blast cast time is 1.5s: a 1s tick does not complete.
    expect(resonance.update(1.0)).toBeNull();
    expect(resonance.state).toBe("casting");

    const result = resonance.update(0.5);
    expect(result).not.toBeNull();
    expect(result!.spell.id).toBe("blast");
    expect(result!.damage).toBe(12);
    expect(resonance.state).toBe("complete");
  });

  it("startCast('blast') has a 1.5s cast time: partial ticks do not complete", () => {
    const resonance = createResonance();

    resonance.startCast("blast");

    expect(resonance.update(1.0)).toBeNull();
    expect(resonance.state).toBe("casting");
    expect(resonance.update(0.4)).toBeNull();
    expect(resonance.state).toBe("casting");

    const result = resonance.update(0.2);
    expect(result).not.toBeNull();
    expect(result!.spell.id).toBe("blast");
    expect(resonance.state).toBe("complete");
  });

  it("startCast('blast') completes with blast damage 12 and range 4", () => {
    const resonance = createResonance();

    resonance.startCast("blast");

    const result = resonance.update(1.5);

    expect(result).not.toBeNull();
    expect(result!.spell.id).toBe("blast");
    expect(result!.damage).toBe(12);
    expect(result!.range).toBe(4);
    expect(resonance.state).toBe("complete");
  });

  it("startCast() with no argument when currentSpellId is 'bolt' enters casting", () => {
    const resonance = createResonance();

    expect(resonance.state).toBe("idle");
    // Default current spell is bolt even before any selection.
    expect(resonance.currentSpellId).toBe("bolt");

    resonance.startCast();

    expect(resonance.state).toBe("casting");
    expect(resonance.currentSpellId).toBe("bolt");
    // A 0.5s tick does not complete the 1s bolt cast.
    expect(resonance.update(0.5)).toBeNull();
    expect(resonance.state).toBe("casting");
  });

  it("spellbook exposes the bolt and blast spells", () => {
    const resonance = createResonance();

    expect(resonance.spellbook.bolt).toEqual({
      id: "bolt",
      name: "Resonance Bolt",
      castTimeSeconds: 1,
      damage: 6,
      range: 6,
    });
    expect(resonance.spellbook.blast).toEqual({
      id: "blast",
      name: "Resonance Blast",
      castTimeSeconds: 1.5,
      damage: 12,
      range: 4,
    });
  });
});
