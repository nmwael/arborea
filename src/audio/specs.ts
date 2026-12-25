export interface ToneSpec {
  wave: OscillatorType;
  frequency: number;
  endFrequency?: number;
  duration: number;
  gain: number;
  detune?: number;
}

export interface NoiseSpec {
  duration: number;
  gain: number;
  filter: {
    type: BiquadFilterType;
    frequency: number;
    q: number;
  };
}

export interface AudioEventSpec {
  tones: readonly ToneSpec[];
  noise?: NoiseSpec;
  /** Random pitch spread as a fraction, e.g. 0.1 means +/-10%. */
  randomPitch?: number;
}

export const AUDIO_EVENTS = [
  "ui:confirm",
  "ui:deny",
  "pickup:saltglass",
  "interact:empty",
  "footstep:stone",
  "bell:toll",
  "combat:swing",
  "combat:hit",
  "combat:block",
  "combat:fall",
  "resonance:cast",
  "resonance:hit",
] as const;

export type AudioEventName = (typeof AUDIO_EVENTS)[number];

export const EVENT_SPECS: Record<AudioEventName, AudioEventSpec> = {
  "ui:confirm": {
    tones: [{ wave: "triangle", frequency: 560, endFrequency: 480, duration: 0.09, gain: 0.22 }],
  },
  "ui:deny": {
    tones: [{ wave: "sine", frequency: 150, endFrequency: 110, duration: 0.14, gain: 0.25 }],
    noise: {
      duration: 0.08,
      gain: 0.1,
      filter: { type: "lowpass", frequency: 420, q: 0.8 },
    },
  },
  "pickup:saltglass": {
    tones: [
      { wave: "sine", frequency: 880, duration: 0.32, gain: 0.2 },
      { wave: "sine", frequency: 1318.5, duration: 0.26, gain: 0.11, detune: 4 },
    ],
  },
  "interact:empty": {
    tones: [],
    noise: {
      duration: 0.08,
      gain: 0.18,
      filter: { type: "bandpass", frequency: 900, q: 1.2 },
    },
  },
  "footstep:stone": {
    tones: [],
    noise: {
      duration: 0.09,
      gain: 0.16,
      filter: { type: "lowpass", frequency: 520, q: 0.7 },
    },
    randomPitch: 0.1,
  },
  "bell:toll": {
    tones: [
      { wave: "sine", frequency: 196, duration: 1.8, gain: 0.16 },
      { wave: "sine", frequency: 294, duration: 1.4, gain: 0.08, detune: -5 },
      { wave: "sine", frequency: 587.3, duration: 0.9, gain: 0.045, detune: 6 },
    ],
  },
  "combat:swing": {
    tones: [],
    noise: {
      duration: 0.16,
      gain: 0.16,
      filter: { type: "bandpass", frequency: 700, q: 0.9 },
    },
    randomPitch: 0.12,
  },
  "combat:hit": {
    tones: [{ wave: "sine", frequency: 110, endFrequency: 70, duration: 0.18, gain: 0.3 }],
    noise: {
      duration: 0.12,
      gain: 0.14,
      filter: { type: "lowpass", frequency: 300, q: 0.7 },
    },
    randomPitch: 0.08,
  },
  "combat:block": {
    tones: [
      { wave: "triangle", frequency: 420, duration: 0.12, gain: 0.16 },
      { wave: "triangle", frequency: 630, duration: 0.1, gain: 0.09, detune: 8 },
    ],
  },
  "combat:fall": {
    tones: [
      { wave: "sine", frequency: 160, endFrequency: 55, duration: 0.4, gain: 0.24 },
    ],
    noise: {
      duration: 0.2,
      gain: 0.1,
      filter: { type: "lowpass", frequency: 240, q: 0.6 },
    },
  },
  "resonance:cast": {
    tones: [
      { wave: "sine", frequency: 440, duration: 0.15, gain: 0.15 },
      { wave: "sine", frequency: 554, duration: 0.15, gain: 0.15 },
      { wave: "sine", frequency: 659, duration: 0.2, gain: 0.18 },
    ],
  },
  "resonance:hit": {
    tones: [
      { wave: "sine", frequency: 220, duration: 0.2, gain: 0.3 },
      { wave: "sine", frequency: 110, endFrequency: 80, duration: 0.3, gain: 0.25 },
    ],
  },
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
