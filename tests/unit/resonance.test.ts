import { describe, it, expect } from "vitest";
import { createResonance } from "../../src/gameplay/resonance";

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
});
