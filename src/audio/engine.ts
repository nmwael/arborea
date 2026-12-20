import {
  EVENT_SPECS,
  clampVolume,
  type AudioEventName,
  type NoiseSpec,
  type ToneSpec,
} from "./specs";
import {
  SCORE_INSTRUMENTS,
  SCORE_SPECS,
  midiToFrequency,
  scoreDurationSeconds,
  type IslandScoreName,
  type ScoreDef,
  type ScoreName,
  type ScoreNote,
} from "./scores";

export type AudioBus = "master" | "sfx" | "ambience" | "music";

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  exponentialRampToValueAtTime(value: number, time: number): unknown;
  cancelScheduledValues(time: number): unknown;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike): AudioNodeLike;
  disconnect(): void;
}

export interface OscillatorNodeLike extends AudioNodeLike {
  type: OscillatorType;
  frequency: AudioParamLike;
  detune: AudioParamLike;
  start(when?: number): void;
  stop(when?: number): void;
  onended: (() => void) | null;
}

export interface GainNodeLike extends AudioNodeLike {
  gain: AudioParamLike;
}

export interface FilterNodeLike extends AudioNodeLike {
  type: BiquadFilterType;
  frequency: AudioParamLike;
  Q: AudioParamLike;
}

export interface AudioBufferLike {
  getChannelData(channel: number): Float32Array;
}

export interface BufferSourceNodeLike extends AudioNodeLike {
  buffer: AudioBufferLike | null;
  loop: boolean;
  start(when?: number): void;
  stop(when?: number): void;
  onended: (() => void) | null;
}

export interface AudioContextLike {
  currentTime: number;
  state: string;
  sampleRate: number;
  destination: AudioNodeLike;
  createOscillator(): OscillatorNodeLike;
  createGain(): GainNodeLike;
  createBiquadFilter(): FilterNodeLike;
  createBufferSource(): BufferSourceNodeLike;
  createBuffer(channels: number, length: number, sampleRate: number): AudioBufferLike;
  resume(): Promise<void>;
  close(): Promise<void>;
}

export interface AudioSnapshot {
  supported: boolean;
  unlocked: boolean;
  muted: boolean;
  ambience: boolean;
  score: ScoreName | IslandScoreName | null;
}

export interface AudioEngine {
  unlock(): void;
  play(event: AudioEventName): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  setVolume(bus: AudioBus, value: number): void;
  startAmbience(): void;
  stopAmbience(): void;
  playScore(name: ScoreName): void;
  playIslandScore(name: IslandScoreName): void;
  stopScore(): void;
  dispose(): void;
  snapshot(): AudioSnapshot;
}

export interface AudioEngineOptions {
  contextFactory?: () => AudioContextLike | null;
}

const DEFAULT_VOLUMES: Record<AudioBus, number> = {
  master: 0.9,
  sfx: 1,
  ambience: 0.7,
  music: 0.7,
};

const AMBIENCE_DRONES = [
  { frequency: 55, wave: "sine" as const, gain: 0.18, detune: -4 },
  { frequency: 82.5, wave: "triangle" as const, gain: 0.09, detune: 3 },
] as const;

const SCORE_START_DELAY = 0.05;
const SCORE_LEAD = 0.2;

interface StoppableSource {
  stop(when?: number): void;
}

interface ScoreSession {
  name: ScoreName | IslandScoreName;
  bus: GainNodeLike;
  sources: Set<StoppableSource>;
  timer: ReturnType<typeof setTimeout> | null;
  generation: number;
}

function detectSupport(): boolean {
  if (typeof AudioContext !== "undefined") return true;
  const legacy = (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext;
  return typeof legacy === "function";
}

function defaultContextFactory(): AudioContextLike | null {
  const ctor =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) return null;
  try {
    return new ctor() as unknown as AudioContextLike;
  } catch {
    return null;
  }
}

export function createAudioEngine(options: AudioEngineOptions = {}): AudioEngine {
  const factory = options.contextFactory ?? defaultContextFactory;
  const supported = options.contextFactory !== undefined || detectSupport();

  let context: AudioContextLike | null = null;
  let master: GainNodeLike | null = null;
  const buses: Partial<Record<Exclude<AudioBus, "master">, GainNodeLike>> = {};
  let ambience: { bus: GainNodeLike; stops: { stop(when: number): void }[] } | null = null;
  let scoreSession: ScoreSession | null = null;
  let currentScore: ScoreName | IslandScoreName | null = null;
  let scoreGeneration = 0;
  let unlocked = false;
  let muted = false;
  let disposed = false;
  const volumes: Record<AudioBus, number> = { ...DEFAULT_VOLUMES };
  const noiseCache = new Map<string, AudioBufferLike>();
  const cleanupTimers = new Set<ReturnType<typeof setTimeout>>();

  function ensureContext(): boolean {
    if (disposed) return false;
    if (context) return true;
    if (!supported) return false;
    let created: AudioContextLike | null = null;
    try {
      created = factory();
    } catch {
      created = null;
    }
    if (!created) return false;
    context = created;
    try {
      master = context.createGain();
      master.gain.setValueAtTime(muted ? 0 : volumes.master, context.currentTime);
      master.connect(context.destination);
      for (const bus of ["sfx", "ambience", "music"] as const) {
        const gain = context.createGain();
        gain.gain.setValueAtTime(volumes[bus], context.currentTime);
        gain.connect(master);
        buses[bus] = gain;
      }
    } catch {
      context = null;
      master = null;
      return false;
    }
    return true;
  }

  function noiseBuffer(ctx: AudioContextLike, duration: number): AudioBufferLike {
    const key = duration.toFixed(3);
    const cached = noiseCache.get(key);
    if (cached) return cached;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    noiseCache.set(key, buffer);
    return buffer;
  }

  function scheduleTone(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    tone: ToneSpec,
    now: number,
    pitch: number,
  ): void {
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = tone.wave;
      oscillator.frequency.setValueAtTime(tone.frequency * pitch, now);
      if (tone.endFrequency !== undefined) {
        oscillator.frequency.exponentialRampToValueAtTime(
          Math.max(1, tone.endFrequency * pitch),
          now + tone.duration,
        );
      }
      if (tone.detune !== undefined) oscillator.detune.setValueAtTime(tone.detune, now);
      const attack = Math.min(0.012, tone.duration * 0.25);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(tone.gain, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.duration);
      oscillator.connect(gain);
      gain.connect(destination);
      oscillator.start(now);
      oscillator.stop(now + tone.duration + 0.02);
      oscillator.onended = () => {
        try {
          oscillator.disconnect();
          gain.disconnect();
        } catch {
          // already disconnected
        }
      };
    } catch {
      // degrade silently
    }
  }

  function scheduleNoise(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    noise: NoiseSpec,
    now: number,
    pitch: number,
  ): void {
    try {
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer(ctx, noise.duration);
      const filter = ctx.createBiquadFilter();
      filter.type = noise.filter.type;
      filter.frequency.setValueAtTime(noise.filter.frequency * pitch, now);
      filter.Q.setValueAtTime(noise.filter.q, now);
      const gain = ctx.createGain();
      const attack = Math.min(0.01, noise.duration * 0.2);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(noise.gain, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + noise.duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(destination);
      source.start(now);
      source.stop(now + noise.duration + 0.02);
      source.onended = () => {
        try {
          source.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // already disconnected
        }
      };
    } catch {
      // degrade silently
    }
  }

  function scheduleScoreNote(
    ctx: AudioContextLike,
    destination: AudioNodeLike,
    note: ScoreNote,
    startTime: number,
    duration: number,
    sources: Set<StoppableSource>,
  ): void {
    const instrument = SCORE_INSTRUMENTS[note.instrument];
    const peak = note.gain ?? 0.2;
    const length = Math.max(0.06, duration);
    const end = startTime + length;
    const attack = Math.min(instrument.attack, length * 0.35);
    if (note.midi !== null) {
      const baseFrequency = midiToFrequency(note.midi);
      for (const partial of instrument.partials) {
        try {
          const oscillator = ctx.createOscillator();
          const gain = ctx.createGain();
          oscillator.type = partial.wave;
          oscillator.frequency.setValueAtTime(baseFrequency * partial.ratio, startTime);
          if (partial.detune !== undefined) {
            oscillator.detune.setValueAtTime(partial.detune, startTime);
          }
          gain.gain.setValueAtTime(0.0001, startTime);
          gain.gain.linearRampToValueAtTime(peak * partial.gain, startTime + attack);
          gain.gain.exponentialRampToValueAtTime(0.0001, end);
          oscillator.connect(gain);
          gain.connect(destination);
          oscillator.start(startTime);
          oscillator.stop(end + 0.02);
          oscillator.onended = () => {
            sources.delete(oscillator);
            try {
              oscillator.disconnect();
              gain.disconnect();
            } catch {
              // already disconnected
            }
          };
          sources.add(oscillator);
        } catch {
          // degrade silently
        }
      }
    }
    if (instrument.noise) {
      try {
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer(
          ctx,
          Math.min(1, Math.max(0.25, length + 0.05)),
        );
        const filter = ctx.createBiquadFilter();
        filter.type = instrument.noise.filter.type;
        filter.frequency.setValueAtTime(instrument.noise.filter.frequency, startTime);
        filter.Q.setValueAtTime(instrument.noise.filter.q, startTime);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(
          peak * instrument.noise.gain,
          startTime + Math.min(instrument.attack, 0.01),
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(destination);
        source.start(startTime);
        source.stop(end + 0.02);
        source.onended = () => {
          sources.delete(source);
          try {
            source.disconnect();
            filter.disconnect();
            gain.disconnect();
          } catch {
            // already disconnected
          }
        };
        sources.add(source);
      } catch {
        // degrade silently
      }
    }
  }

  function scheduleScoreIteration(
    session: ScoreSession,
    def: ScoreDef,
    startTime: number,
  ): void {
    if (!context) return;
    const beatSeconds = 60 / def.bpm;
    for (const note of def.notes) {
      scheduleScoreNote(
        context,
        session.bus,
        note,
        startTime + note.beat * beatSeconds,
        note.duration * beatSeconds,
        session.sources,
      );
    }
  }

  function scheduleCleanup(callback: () => void, delayMs: number): void {
    const timer = setTimeout(() => {
      cleanupTimers.delete(timer);
      callback();
    }, Math.max(0, delayMs));
    cleanupTimers.add(timer);
  }

  function releaseScoreSession(
    session: ScoreSession,
    fadeSeconds: number,
    startAtTime?: number,
  ): void {
    if (session.timer !== null) {
      clearTimeout(session.timer);
      session.timer = null;
    }
    if (!context) return;
    const now = context.currentTime;
    const startAt = startAtTime ?? now;
    try {
      session.bus.gain.cancelScheduledValues(startAt);
      session.bus.gain.setValueAtTime(1, startAt);
      session.bus.gain.linearRampToValueAtTime(0.0001, startAt + fadeSeconds);
    } catch {
      // degrade silently
    }
    scheduleCleanup(
      () => {
        try {
          session.bus.disconnect();
        } catch {
          // already disconnected
        }
      },
      Math.max(0, startAt - now + fadeSeconds + 0.1) * 1000,
    );
  }

  function cutScoreSession(session: ScoreSession, fadeSeconds: number): void {
    if (session.timer !== null) {
      clearTimeout(session.timer);
      session.timer = null;
    }
    if (!context) return;
    const now = context.currentTime;
    try {
      session.bus.gain.cancelScheduledValues(now);
      session.bus.gain.setValueAtTime(session.bus.gain.value, now);
      session.bus.gain.linearRampToValueAtTime(0.0001, now + fadeSeconds);
    } catch {
      // degrade silently
    }
    for (const source of [...session.sources]) {
      try {
        source.stop(now + fadeSeconds + 0.02);
      } catch {
        // already stopped
      }
    }
    session.sources.clear();
    scheduleCleanup(
      () => {
        try {
          session.bus.disconnect();
        } catch {
          // already disconnected
        }
      },
      (fadeSeconds + 0.1) * 1000,
    );
  }

  function scheduleScoreEnd(
    session: ScoreSession,
    def: ScoreDef,
    startTime: number,
    duration: number,
    chained: boolean,
  ): void {
    if (!context) return;
    const generation = session.generation;
    const boundary = startTime + duration;
    let delaySeconds: number;
    if (def.loop || def.next !== undefined) {
      delaySeconds = chained ? duration : startTime + duration - SCORE_LEAD - context.currentTime;
    } else {
      delaySeconds = startTime + duration - context.currentTime + 0.05;
    }
    session.timer = setTimeout(() => {
      session.timer = null;
      if (disposed || generation !== scoreGeneration || scoreSession !== session) return;
      if (def.loop) {
        scheduleScoreIteration(session, def, boundary);
        scheduleScoreEnd(session, def, boundary, duration, true);
        return;
      }
      if (def.next !== undefined) {
        releaseScoreSession(session, 0.35, boundary);
        startScoreSession(def.next, boundary, true);
        return;
      }
      releaseScoreSession(session, 0.05);
      scoreSession = null;
      if (currentScore === def.id) currentScore = null;
    }, Math.max(0, delaySeconds * 1000));
  }

  function startScoreSession(
    name: ScoreName | IslandScoreName,
    startAt?: number,
    chained = false,
  ): void {
    if (!context || !buses.music) return;
    const def = SCORE_SPECS[name];
    const now = context.currentTime;
    const startTime = startAt ?? now + SCORE_START_DELAY;
    let bus: GainNodeLike;
    try {
      bus = context.createGain();
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.linearRampToValueAtTime(1, now + 0.35);
      bus.connect(buses.music);
    } catch {
      return;
    }
    const session: ScoreSession = {
      name,
      bus,
      sources: new Set(),
      timer: null,
      generation: ++scoreGeneration,
    };
    scoreSession = session;
    currentScore = name;
    scheduleScoreIteration(session, def, startTime);
    scheduleScoreEnd(session, def, startTime, scoreDurationSeconds(def), chained);
  }

  function stopAmbience(): void {
    if (!ambience || !context) return;
    const { bus, stops } = ambience;
    ambience = null;
    const now = context.currentTime;
    try {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(bus.gain.value, now);
      bus.gain.linearRampToValueAtTime(0.0001, now + 0.6);
      for (const source of stops) source.stop(now + 0.65);
    } catch {
      // degrade silently
    }
  }

  function startAmbience(): void {
    if (!unlocked || muted || disposed || !context || !buses.ambience || ambience) return;
    const ctx = context;
    const destination = buses.ambience;
    const now = ctx.currentTime;
    try {
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.linearRampToValueAtTime(0.9, now + 2.4);
      bus.connect(destination);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(320, now);
      filter.Q.setValueAtTime(0.6, now);
      filter.connect(bus);

      const stops: { stop(when: number): void }[] = [];
      for (const drone of AMBIENCE_DRONES) {
        const oscillator = ctx.createOscillator();
        oscillator.type = drone.wave;
        oscillator.frequency.setValueAtTime(drone.frequency, now);
        oscillator.detune.setValueAtTime(drone.detune, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(drone.gain, now);
        oscillator.connect(gain);
        gain.connect(filter);
        oscillator.start(now);
        stops.push(oscillator);
      }

      const hush = ctx.createBufferSource();
      hush.buffer = noiseBuffer(ctx, 2);
      hush.loop = true;
      const hushFilter = ctx.createBiquadFilter();
      hushFilter.type = "bandpass";
      hushFilter.frequency.setValueAtTime(420, now);
      hushFilter.Q.setValueAtTime(0.5, now);
      const hushGain = ctx.createGain();
      hushGain.gain.setValueAtTime(0.05, now);
      hush.connect(hushFilter);
      hushFilter.connect(hushGain);
      hushGain.connect(bus);
      hush.start(now);
      stops.push(hush);

      ambience = { bus, stops };
    } catch {
      ambience = null;
    }
  }

  return {
    unlock() {
      if (disposed) return;
      if (!ensureContext() || !context) return;
      if (context.state === "suspended") {
        try {
          const resumed = context.resume();
          if (resumed && typeof resumed.catch === "function") resumed.catch(() => {});
        } catch {
          // degrade silently
        }
      }
      unlocked = true;
    },
    play(event) {
      if (!unlocked || muted || disposed || !context || !buses.sfx) return;
      const spec = EVENT_SPECS[event];
      const now = context.currentTime;
      const pitch = spec.randomPitch
        ? 1 + (Math.random() * 2 - 1) * spec.randomPitch
        : 1;
      for (const tone of spec.tones) scheduleTone(context, buses.sfx, tone, now, pitch);
      if (spec.noise) scheduleNoise(context, buses.sfx, spec.noise, now, pitch);
    },
    setMuted(next) {
      muted = next;
      if (context && master) {
        const now = context.currentTime;
        try {
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(master.gain.value, now);
          master.gain.linearRampToValueAtTime(muted ? 0 : volumes.master, now + 0.05);
        } catch {
          // degrade silently
        }
      }
      if (muted) stopAmbience();
      else if (unlocked) startAmbience();
    },
    isMuted() {
      return muted;
    },
    setVolume(bus, value) {
      const clamped = clampVolume(value);
      volumes[bus] = clamped;
      if (!context) return;
      try {
        if (bus === "master") {
          if (master && !muted) master.gain.setValueAtTime(clamped, context.currentTime);
          return;
        }
        buses[bus]?.gain.setValueAtTime(clamped, context.currentTime);
      } catch {
        // degrade silently
      }
    },
    startAmbience,
    stopAmbience,
    playScore(name) {
      if (!unlocked || muted || disposed || !context || !buses.music) return;
      if (scoreSession) {
        cutScoreSession(scoreSession, 0.12);
        scoreSession = null;
      }
      scoreGeneration += 1;
      startScoreSession(name);
    },
    playIslandScore(name) {
      // Island scores are short transition cues
      if (!unlocked || muted || disposed || !context || !buses.music) return;
      if (scoreSession) {
        cutScoreSession(scoreSession, 0.12);
        scoreSession = null;
      }
      scoreGeneration += 1;
      startScoreSession(name);
    },
    stopScore() {
      if (scoreSession) {
        cutScoreSession(scoreSession, 0.12);
        scoreSession = null;
      }
      currentScore = null;
      scoreGeneration += 1;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopAmbience();
      if (scoreSession) {
        cutScoreSession(scoreSession, 0);
        scoreSession = null;
      }
      currentScore = null;
      scoreGeneration += 1;
      for (const timer of cleanupTimers) clearTimeout(timer);
      cleanupTimers.clear();
      const ctx = context;
      context = null;
      master = null;
      unlocked = false;
      delete buses.sfx;
      delete buses.ambience;
      delete buses.music;
      noiseCache.clear();
      if (ctx) {
        try {
          const closing = ctx.close();
          if (closing && typeof closing.catch === "function") closing.catch(() => {});
        } catch {
          // degrade silently
        }
      }
    },
    snapshot() {
      return {
        supported,
        unlocked,
        muted,
        ambience: ambience !== null,
        score: currentScore,
      };
    },
  };
}
