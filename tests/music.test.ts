import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SCORE_INSTRUMENTS,
  SCORE_NAMES,
  SCORE_SPECS,
  midiToFrequency,
  scoreDurationSeconds,
  type ScoreDef,
  type ScoreNote,
} from "../src/audio/scores";
import { createAudioEngine, type AudioContextLike } from "../src/audio/engine";

interface FakeParam {
  value: number;
  setValueAtTime(value: number, time: number): FakeParam;
  linearRampToValueAtTime(value: number, time: number): FakeParam;
  exponentialRampToValueAtTime(value: number, time: number): FakeParam;
  cancelScheduledValues(time: number): FakeParam;
}

function fakeParam(value = 0): FakeParam {
  const param: FakeParam = {
    value,
    setValueAtTime(next) {
      param.value = next;
      return param;
    },
    linearRampToValueAtTime(next) {
      param.value = next;
      return param;
    },
    exponentialRampToValueAtTime(next) {
      param.value = next;
      return param;
    },
    cancelScheduledValues() {
      return param;
    },
  };
  return param;
}

function fakeNode() {
  return {
    connect<T>(destination: T): T {
      return destination;
    },
    disconnect() {},
  };
}

function createFakeAudio() {
  const record = {
    oscillators: 0,
    gains: 0,
    filters: 0,
    sources: 0,
    starts: 0,
    stops: 0,
  };
  const context = {
    currentTime: 0,
    state: "suspended",
    sampleRate: 48_000,
    destination: fakeNode(),
    createOscillator() {
      record.oscillators += 1;
      return {
        type: "sine",
        frequency: fakeParam(440),
        detune: fakeParam(0),
        ...fakeNode(),
        start() {
          record.starts += 1;
        },
        stop() {
          record.stops += 1;
        },
        onended: null,
      };
    },
    createGain() {
      record.gains += 1;
      return { gain: fakeParam(1), ...fakeNode() };
    },
    createBiquadFilter() {
      record.filters += 1;
      return { type: "lowpass", frequency: fakeParam(350), Q: fakeParam(1), ...fakeNode() };
    },
    createBufferSource() {
      record.sources += 1;
      return {
        buffer: null,
        loop: false,
        ...fakeNode(),
        start() {
          record.starts += 1;
        },
        stop() {
          record.stops += 1;
        },
        onended: null,
      };
    },
    createBuffer(_channels: number, length: number) {
      return { getChannelData: () => new Float32Array(length) };
    },
    resume() {
      context.state = "running";
      return Promise.resolve();
    },
    close() {
      context.state = "closed";
      return Promise.resolve();
    },
  };
  return { context, record };
}

function makeEngine(context: ReturnType<typeof createFakeAudio>["context"]) {
  return createAudioEngine({
    contextFactory: () => context as unknown as AudioContextLike,
  });
}

function totalBeats(score: ScoreDef): number {
  return score.bars * score.beatsPerBar;
}

function notesOf(score: ScoreDef): readonly ScoreNote[] {
  return score.notes;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("music score specs", () => {
  it("defines intro, exploration, combat, death, and victory scores", () => {
    expect([...SCORE_NAMES]).toEqual(["intro", "exploration", "combat", "death", "victory"]);
  });

  it("writes well-formed, short original scores", () => {
    for (const name of SCORE_NAMES) {
      const score = SCORE_SPECS[name];
      expect(score.id, name).toBe(name);
      expect(score.title.length, name).toBeGreaterThan(2);
      expect(score.description.length, name).toBeGreaterThan(10);
      expect(score.bpm, name).toBeGreaterThanOrEqual(40);
      expect(score.bpm, name).toBeLessThanOrEqual(160);
      expect(score.bars, name).toBeGreaterThanOrEqual(3);
      expect(score.beatsPerBar, name).toBeGreaterThanOrEqual(3);
      expect(notesOf(score).length, name).toBeGreaterThanOrEqual(12);
      const beats = totalBeats(score);
      const instruments = new Set<string>();
      for (const note of notesOf(score)) {
        expect(note.beat, name).toBeGreaterThanOrEqual(0);
        expect(note.beat, name).toBeLessThan(beats);
        expect(note.duration, name).toBeGreaterThan(0);
        expect(note.beat + note.duration, `${name} note at ${note.beat}`).toBeLessThanOrEqual(
          beats + 0.001,
        );
        expect(SCORE_INSTRUMENTS[note.instrument], `${name}:${note.instrument}`).toBeDefined();
        instruments.add(note.instrument);
        if (note.instrument !== "drum" && note.instrument !== "rattle") {
          expect(note.midi, `${name} pitched note`).not.toBeNull();
        }
        if (note.midi !== null) {
          expect(note.midi, name).toBeGreaterThanOrEqual(24);
          expect(note.midi, name).toBeLessThanOrEqual(96);
        }
        if (note.gain !== undefined) {
          expect(note.gain, name).toBeGreaterThan(0);
          expect(note.gain, name).toBeLessThanOrEqual(0.5);
        }
      }
      expect(instruments.size, name).toBeGreaterThanOrEqual(2);
      const duration = scoreDurationSeconds(score);
      expect(duration, name).toBeGreaterThanOrEqual(3);
      expect(duration, name).toBeLessThanOrEqual(35);
    }
  });

  it("gives the scores distinct roles and safe transitions", () => {
    expect(SCORE_SPECS.intro.loop).toBe(false);
    expect(SCORE_SPECS.intro.next).toBe("exploration");
    expect(SCORE_SPECS.exploration.loop).toBe(true);
    expect(SCORE_SPECS.combat.loop).toBe(true);
    expect(SCORE_SPECS.death.loop).toBe(false);
    expect(SCORE_SPECS.death.next).toBeUndefined();
    expect(SCORE_SPECS.victory.loop).toBe(false);
    expect(SCORE_SPECS.victory.next).toBe("exploration");
    for (const name of SCORE_NAMES) {
      const next = SCORE_SPECS[name].next;
      if (next !== undefined) expect(SCORE_SPECS[next], `${name} -> ${next}`).toBeDefined();
    }
    const titles = SCORE_NAMES.map((name) => SCORE_SPECS[name].title);
    expect(new Set(titles).size).toBe(SCORE_NAMES.length);
  });

  it("gives the death score a descending whistle dirge and intro a whistle motif", () => {
    const deathWhistle = notesOf(SCORE_SPECS.death)
      .filter((note) => note.instrument === "whistle" && note.midi !== null)
      .sort((a, b) => a.beat - b.beat)
      .map((note) => note.midi as number);
    expect(deathWhistle.length).toBeGreaterThanOrEqual(4);
    expect(deathWhistle[0]).toBeGreaterThan(deathWhistle[deathWhistle.length - 1]);
    const introWhistle = notesOf(SCORE_SPECS.intro).filter(
      (note) => note.instrument === "whistle",
    );
    expect(introWhistle.length).toBeGreaterThanOrEqual(4);
  });

  it("lets the electric guitar pitch in without dominating every score", () => {
    const withGuitar = SCORE_NAMES.filter((name) =>
      notesOf(SCORE_SPECS[name]).some((note) => note.instrument === "guitar"),
    );
    expect(withGuitar).toEqual(["intro", "exploration", "combat", "victory"]);
    const introGuitar = notesOf(SCORE_SPECS.intro).filter(
      (note) => note.instrument === "guitar",
    );
    expect(introGuitar.every((note) => note.beat >= 16)).toBe(true);
  });

  it("converts MIDI note numbers to equal-tempered frequencies", () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 5);
    expect(midiToFrequency(57)).toBeCloseTo(220, 5);
    expect(midiToFrequency(60)).toBeCloseTo(261.63, 1);
  });
});

describe("music score engine", () => {
  it("stays silent until unlocked, then plays and reports the requested score", () => {
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);

    engine.playScore("intro");
    expect(engine.snapshot().score).toBeNull();
    expect(record.oscillators).toBe(0);

    engine.unlock();
    engine.playScore("intro");
    expect(engine.snapshot().score).toBe("intro");
    expect(record.oscillators).toBeGreaterThan(0);
    expect(record.starts).toBeGreaterThan(0);

    engine.stopScore();
    expect(engine.snapshot().score).toBeNull();
  });

  it("clears a one-shot score after its duration", () => {
    vi.useFakeTimers();
    const { context } = createFakeAudio();
    const engine = makeEngine(context);
    engine.unlock();
    engine.playScore("death");
    expect(engine.snapshot().score).toBe("death");
    vi.advanceTimersByTime(scoreDurationSeconds(SCORE_SPECS.death) * 1000 + 250);
    expect(engine.snapshot().score).toBeNull();
  });

  it("moves from the intro into the looping exploration score", () => {
    vi.useFakeTimers();
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);
    engine.unlock();
    engine.playScore("intro");
    vi.advanceTimersByTime(scoreDurationSeconds(SCORE_SPECS.intro) * 1000 + 250);
    expect(engine.snapshot().score).toBe("exploration");
    const scheduled = record.oscillators;
    vi.advanceTimersByTime(scoreDurationSeconds(SCORE_SPECS.exploration) * 1000);
    expect(engine.snapshot().score).toBe("exploration");
    expect(record.oscillators).toBeGreaterThan(scheduled);
  });

  it("does not start a score while muted and keeps the current one across mute toggles", () => {
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);
    engine.unlock();
    engine.playScore("exploration");
    expect(engine.snapshot().score).toBe("exploration");

    engine.setMuted(true);
    expect(engine.snapshot().muted).toBe(true);
    expect(engine.snapshot().score).toBe("exploration");
    const before = record.oscillators;
    engine.playScore("death");
    expect(engine.snapshot().score).toBe("exploration");
    expect(record.oscillators).toBe(before);

    engine.setMuted(false);
    expect(engine.snapshot().muted).toBe(false);
    expect(engine.snapshot().score).toBe("exploration");
  });

  it("stops active score sources and degrades silently without Web Audio", () => {
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);
    engine.unlock();
    engine.playScore("combat");
    const stopsBefore = record.stops;
    engine.stopScore();
    expect(record.stops).toBeGreaterThan(stopsBefore);
    engine.dispose();
    engine.playScore("intro");
    expect(engine.snapshot().score).toBeNull();

    const silent = createAudioEngine({ contextFactory: () => null });
    expect(() => {
      silent.unlock();
      silent.playScore("victory");
      silent.stopScore();
      silent.dispose();
    }).not.toThrow();
    expect(silent.snapshot().score).toBeNull();
  });
});
