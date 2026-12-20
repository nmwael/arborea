import { describe, expect, it } from "vitest";
import { AUDIO_EVENTS, EVENT_SPECS, clampVolume } from "../src/audio/specs";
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
    resumes: 0,
    closes: 0,
    oscillators: 0,
    gains: 0,
    filters: 0,
    sources: 0,
    buffers: 0,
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
      };
    },
    createBuffer(_channels: number, length: number) {
      record.buffers += 1;
      return { getChannelData: () => new Float32Array(length) };
    },
    resume() {
      record.resumes += 1;
      context.state = "running";
      return Promise.resolve();
    },
    close() {
      record.closes += 1;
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

describe("audio event specs", () => {
  it("defines an audible, short spec for every event", () => {
    expect(AUDIO_EVENTS.length).toBeGreaterThanOrEqual(6);
    for (const event of AUDIO_EVENTS) {
      const spec = EVENT_SPECS[event];
      expect(spec, event).toBeDefined();
      const gains = [...spec.tones.map((tone) => tone.gain), spec.noise?.gain ?? 0];
      const durations = [...spec.tones.map((tone) => tone.duration), spec.noise?.duration ?? 0];
      const peakGain = Math.max(...gains);
      expect(peakGain, event).toBeGreaterThanOrEqual(0.12);
      expect(peakGain, event).toBeLessThanOrEqual(0.6);
      expect(Math.max(...durations), event).toBeLessThanOrEqual(2.5);
      for (const tone of spec.tones) {
        expect(tone.frequency, event).toBeGreaterThan(40);
        expect(tone.frequency, event).toBeLessThan(4000);
        expect(tone.duration, event).toBeGreaterThan(0.02);
      }
      if (spec.noise) {
        expect(spec.noise.filter.frequency, event).toBeGreaterThan(80);
        expect(spec.noise.filter.frequency, event).toBeLessThan(4000);
      }
    }
  });

  it("keeps the signal bell long and the interface ticks short", () => {
    expect(EVENT_SPECS["bell:toll"].tones[0].duration).toBeGreaterThan(1);
    expect(EVENT_SPECS["ui:confirm"].tones[0].duration).toBeLessThan(0.2);
  });
});

describe("clampVolume", () => {
  it("clamps values into the 0 to 1 range", () => {
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(2)).toBe(1);
    expect(clampVolume(0.35)).toBeCloseTo(0.35);
    expect(clampVolume(Number.NaN)).toBe(0);
  });
});

describe("audio engine", () => {
  it("stays silent until a user gesture unlocks it", () => {
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);

    engine.play("ui:confirm");
    expect(record.oscillators).toBe(0);
    expect(engine.snapshot().unlocked).toBe(false);

    engine.unlock();
    expect(record.resumes).toBe(1);
    expect(engine.snapshot().unlocked).toBe(true);

    engine.play("ui:confirm");
    expect(record.oscillators).toBeGreaterThan(0);
    expect(record.starts).toBeGreaterThan(0);
    expect(record.stops).toBeGreaterThan(0);
  });

  it("plays noise events through a filter", () => {
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);
    engine.unlock();
    engine.play("footstep:stone");
    expect(record.buffers).toBeGreaterThan(0);
    expect(record.sources).toBeGreaterThan(0);
    expect(record.filters).toBeGreaterThan(0);
  });

  it("mutes all output and stops ambience until unmuted", () => {
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);
    engine.unlock();
    engine.startAmbience();
    expect(engine.snapshot().ambience).toBe(true);

    const beforeMute = record.oscillators;
    engine.setMuted(true);
    expect(engine.snapshot().muted).toBe(true);
    expect(engine.snapshot().ambience).toBe(false);

    engine.play("pickup:saltglass");
    expect(record.oscillators).toBe(beforeMute);

    engine.setMuted(false);
    expect(engine.snapshot().muted).toBe(false);
    expect(engine.snapshot().ambience).toBe(true);
  });

  it("starts ambience only after unlock", () => {
    const { context } = createFakeAudio();
    const engine = makeEngine(context);
    engine.startAmbience();
    expect(engine.snapshot().ambience).toBe(false);
    engine.unlock();
    engine.startAmbience();
    expect(engine.snapshot().ambience).toBe(true);
  });

  it("degrades silently when Web Audio cannot start", () => {
    const engine = createAudioEngine({ contextFactory: () => null });
    expect(() => {
      engine.unlock();
      engine.play("ui:deny");
      engine.setMuted(true);
      engine.setVolume("master", 2);
      engine.dispose();
      engine.play("bell:toll");
    }).not.toThrow();
    expect(engine.snapshot().unlocked).toBe(false);
    expect(engine.snapshot().muted).toBe(true);
  });

  it("closes the context on dispose and ignores later calls", () => {
    const { context, record } = createFakeAudio();
    const engine = makeEngine(context);
    engine.unlock();
    engine.dispose();
    expect(record.closes).toBe(1);
    const oscillators = record.oscillators;
    engine.play("ui:confirm");
    engine.unlock();
    expect(record.oscillators).toBe(oscillators);
  });
});
