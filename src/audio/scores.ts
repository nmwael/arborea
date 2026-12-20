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
  type ScoreDef,
  type ScoreName,
  type ScoreNote,
} from "./scores";

export type InstrumentName =
  | "whistle"
  | "trumpet"
  | "guitar"
  | "bass"
  | "drum"
  | "rattle";

export interface ScorePartial {
  ratio: number;
  wave: OscillatorType;
  gain: number;
  detune?: number;
}

export interface ScoreInstrument {
  attack: number;
  partials: readonly ScorePartial[];
  noise?: {
    gain: number;
    filter: {
      type: BiquadFilterType;
      frequency: number;
      q: number;
    };
  };
}

export interface ScoreNote {
  /** Offset from the start of the score, in beats. */
  beat: number;
  /** MIDI note number, or null for unpitched percussion. */
  midi: number | null;
  /** Length in beats. */
  duration: number;
  instrument: InstrumentName;
  /** Peak gain of the note before partial/noise scaling. Defaults to 0.2. */
  gain?: number;
}

export interface ScoreDef {
  id: ScoreName | IslandScoreName;
  title: string;
  description: string;
  bpm: number;
  beatsPerBar: number;
  bars: number;
  loop: boolean;
  /** Optional score to start at the end of a non-looping score. */
  next?: ScoreName;
  notes: readonly ScoreNote[];
}

export const SCORE_NAMES = ["intro", "exploration", "combat", "death", "victory"] as const;

export type ScoreName = (typeof SCORE_NAMES)[number];

export const ISLAND_SCORE_NAMES = [
  "saltwatch",
  "thornhollow",
  "emberfall",
  "stillmere",
  "bonegate",
  "glassharbor",
  "mournhaven",
  "briarwick",
  "highmarch",
  "lumenfall",
] as const;

export type IslandScoreName = (typeof ISLAND_SCORE_NAMES)[number];

export const SCORE_SPECS: Record<ScoreName | IslandScoreName, ScoreDef> = {
  intro: {
    id: "intro",
    title: "The Vesper Chain",
    description:
      "Title cue: lonesome whistle motif over sparse drums and walking bass, with the twangy electric guitar pitching in for the last two bars.",
    bpm: 66,
    beatsPerBar: 4,
    bars: 6,
    loop: false,
    next: "exploration",
    notes: INTRO_NOTES,
  },
  exploration: {
    id: "exploration",
    title: "Salt on the Wind",
    description:
      "Outdoor exploration loop in D Dorian: whistle melody, walking bass, kick and shaker groove, and a twangy guitar riff in the back half.",
    bpm: 84,
    beatsPerBar: 4,
    bars: 8,
    loop: true,
    notes: EXPLORATION_NOTES,
  },
  combat: {
    id: "combat",
    title: "The Bell Answers",
    description:
      "Tense combat loop: galloping drum, low ostinato, dramatic trumpet figure, and electric guitar power-chord stabs in D minor.",
    bpm: 112,
    beatsPerBar: 4,
    bars: 8,
    loop: true,
    notes: COMBAT_NOTES,
  },
  death: {
    id: "death",
    title: "The Tide Goes Out",
    description:
      "Somber death sting: a solo whistle dirge over a low drone, closed by one deep drum thump.",
    bpm: 66,
    beatsPerBar: 4,
    bars: 4,
    loop: false,
    notes: DEATH_NOTES,
  },
  victory: {
    id: "victory",
    title: "The Bell Holds",
    description:
      "Short victory cue in D major: rising trumpet fanfare over twangy guitar chords, bass, and a soft drum kit.",
    bpm: 96,
    beatsPerBar: 4,
    bars: 4,
    loop: false,
    next: "exploration",
    notes: VICTORY_NOTES,
  },
  // Island transition scores - Morricone-inspired atmospheric music
  saltwatch: {
    id: "saltwatch",
    title: "Saltwatch",
    description: "Island transition music cue.",
    bpm: 72,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Harmonic chord stack at the start: whistle + bass fifth
      { beat: 0, midi: 72, duration: 2, instrument: "whistle", gain: 0.2 },
      { beat: 0, midi: 58, duration: 2, instrument: "bass", gain: 0.18 },
      // Whistle melody line enters
      { beat: 2, midi: 74, duration: 2, instrument: "whistle", gain: 0.2 },
      { beat: 4, midi: 72, duration: 2, instrument: "bass", gain: 0.18 },
      { beat: 6, midi: 74, duration: 2, instrument: "whistle", gain: 0.2 },
      // Final resolved chord
      { beat: 7, midi: 72, duration: 1, instrument: "whistle", gain: 0.3 },
      { beat: 7, midi: 58, duration: 1, instrument: "bass", gain: 0.25 },
    ],
  },
  thornhollow: {
    id: "thornhollow",
    title: "Thornhollow",
    description: "Island transition music cue.",
    bpm: 72,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Bass drone with whistle counter-melody
      { beat: 0, midi: 60, duration: 1, instrument: "bass", gain: 0.25 },
      { beat: 0, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 0.5, midi: 62, duration: 1, instrument: "whistle", gain: 0.18 },
      { beat: 1.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Continuing pattern: bass enters on beat 2
      { beat: 2, midi: 60, duration: 1, instrument: "bass", gain: 0.25 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 2.5, midi: 62, duration: 1, instrument: "whistle", gain: 0.18 },
      { beat: 3.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Bar 3-4: same pattern transposed
      { beat: 4, midi: 60, duration: 1, instrument: "bass", gain: 0.25 },
      { beat: 4, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 4.5, midi: 62, duration: 1, instrument: "whistle", gain: 0.18 },
      { beat: 5.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Bar 5-6: resolution
      { beat: 6, midi: 60, duration: 2, instrument: "bass", gain: 0.25 },
      { beat: 8, midi: 62, duration: 1, instrument: "whistle", gain: 0.18 },
    ],
  },
  emberfall: {
    id: "emberfall",
    title: "Emberfall",
    description: "Island transition music cue.",
    bpm: 100,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Bass enters with trumpet fanfare
      { beat: 0, midi: 45, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 0, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 0, midi: 67, duration: 1, instrument: "trumpet", gain: 0.18 },
      // Second beat: bass continues, trumpet drops
      { beat: 1, midi: 45, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 1, midi: 67, duration: 1, instrument: "trumpet", gain: 0.18 },
      // Third beat: bass pattern
      { beat: 2, midi: 45, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Fourth beat: trumpet melody
      { beat: 3, midi: 67, duration: 1, instrument: "trumpet", gain: 0.18 },
      { beat: 3, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Fifth beat: bass pattern
      { beat: 4, midi: 45, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 4.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Sixth beat: trumpet response
      { beat: 5, midi: 67, duration: 1, instrument: "trumpet", gain: 0.18 },
      { beat: 5.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Seventh bar: bass resolution
      { beat: 6, midi: 45, duration: 2, instrument: "bass", gain: 0.2 },
      { beat: 7, midi: 67, duration: 1, instrument: "trumpet", gain: 0.18 },
      // Eighth bar: final cadence
      { beat: 8, midi: 67, duration: 1, instrument: "trumpet", gain: 0.18 },
    ],
  },
  stillmere: {
    id: "stillmere",
    title: "Stillmere",
    description: "Island transition music cue.",
    bpm: 50,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Slow bass with wandering whistle
      { beat: 0, midi: 36, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 0, midi: 69, duration: 1, instrument: "whistle", gain: 0.15 },
      { beat: 1, midi: 36, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 1, midi: 69, duration: 1, instrument: "whistle", gain: 0.15 },
      // Bar 2: slight variation
      { beat: 2, midi: 36, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 2, midi: 69, duration: 1, instrument: "whistle", gain: 0.15 },
      { beat: 3, midi: 36, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 3, midi: 69, duration: 1, instrument: "whistle", gain: 0.15 },
      // Bar 3: descending bass
      { beat: 4, midi: 36, duration: 2, instrument: "bass", gain: 0.18 },
      { beat: 5, midi: 69, duration: 1, instrument: "whistle", gain: 0.15 },
      { beat: 5, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      // Bar 4: resolved ending
      { beat: 6, midi: 36, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 7, midi: 69, duration: 1, instrument: "whistle", gain: 0.15 },
      { beat: 8, midi: 36, duration: 1, instrument: "bass", gain: 0.18 },
    ],
  },
  bonegate: {
    id: "bonegate",
    title: "Bonegate",
    description: "Island transition music cue.",
    bpm: 40,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Slow, ponderous bass with sparse whistle
      { beat: 0, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 0, midi: 60, duration: 1, instrument: "whistle", gain: 0.16 },
      { beat: 1, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      { beat: 1.5, midi: 60, duration: 1, instrument: "whistle", gain: 0.16 },
      // Bar 2: bass continues, whistle rests
      { beat: 2, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      { beat: 2.5, midi: 60, duration: 1, instrument: "whistle", gain: 0.16 },
      // Bar 3: gradual rise
      { beat: 3, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 3, midi: 60, duration: 1, instrument: "whistle", gain: 0.16 },
      { beat: 3.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Bar 4: reaching upward
      { beat: 4, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 4, midi: 60, duration: 1, instrument: "whistle", gain: 0.16 },
      { beat: 5, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 5.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Bar 5: turning point
      { beat: 6, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 6, midi: 60, duration: 1, instrument: "whistle", gain: 0.16 },
      { beat: 7, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 7.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Bar 6-8: slow resolution
      { beat: 7, midi: 34, duration: 1, instrument: "bass", gain: 0.2 },
      { beat: 8, midi: 60, duration: 1, instrument: "whistle", gain: 0.16 },
    ],
  },
  glassharbor: {
    id: "glassharbor",
    title: "Glassharbor",
    description: "Island transition music cue.",
    bpm: 80,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Ethereal whistle harmonies with subtle drum
      { beat: 0, midi: 62, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 0, midi: 64, duration: 1, instrument: "whistle", gain: 0.2, gain: 0.15 },
      { beat: 0, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Second beat: upper register whistle
      { beat: 1, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Third beat: lower register
      { beat: 2, midi: 62, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Fourth beat: harmonic return
      { beat: 3, midi: 62, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 3, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Fifth beat: sequential pattern
      { beat: 4, midi: 62, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 4, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Sixth bar: sequential ascent
      { beat: 5, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 6, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      { beat: 7, midi: 62, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 8, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
    ],
  },
  mournhaven: {
    id: "mournhaven",
    title: "Mournhaven",
    description: "Island transition music cue.",
    bpm: 45,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Solemn bass with mournful whistle
      { beat: 0, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 0, midi: 57, duration: 1, instrument: "whistle", gain: 0.15 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      { beat: 0.5, midi: 57, duration: 1, instrument: "whistle", gain: 0.15 },
      // Second bar: descending pattern
      { beat: 1, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      { beat: 1.5, midi: 57, duration: 1, instrument: "whistle", gain: 0.15 },
      // Second beat variation
      { beat: 2, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      { beat: 2.5, midi: 57, duration: 1, instrument: "whistle", gain: 0.15 },
      // Third bar: same pattern
      { beat: 3, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 3, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      { beat: 3.5, midi: 57, duration: 1, instrument: "whistle", gain: 0.15 },
      // Fourth bar: final breath
      { beat: 4, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 4, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      { beat: 4.5, midi: 57, duration: 1, instrument: "whistle", gain: 0.15 },
      // Fifth bar: same
      { beat: 5, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 5, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      { beat: 5.5, midi: 57, duration: 1, instrument: "whistle", gain: 0.15 },
      // Sixth bar: resolution
      { beat: 6, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 6.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      { beat: 7, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 7.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      // Seventh bar: final breath
      { beat: 7, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
      { beat: 7.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.12 },
      // Eighth bar: final note
      { beat: 8, midi: 38, duration: 1, instrument: "bass", gain: 0.18 },
    ],
  },
  briarwick: {
    id: "briarwick",
    title: "Briarwick",
    description: "Island transition music cue.",
    bpm: 88,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Lively whistle tune with drum pulse
      { beat: 0, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 0, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      { beat: 1, midi: 66, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      // Second beat: whistle harmony
      { beat: 2, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      { beat: 2, midi: 66, duration: 1, instrument: "whistle", gain: 0.2 },
      // Second beat: drum hit
      { beat: 2.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      // Third beat: whistle melody continues
      { beat: 3, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 3, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      { beat: 3, midi: 66, duration: 1, instrument: "whistle", gain: 0.2 },
      // Fourth beat: drum fill
      { beat: 3.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      // Fifth bar: same pattern
      { beat: 4, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 4, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      { beat: 5, midi: 66, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 5.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      // Sixth bar: pattern repeats
      { beat: 6, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 6.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      { beat: 7, midi: 66, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 7.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.18 },
      // Seventh bar: approaching end
      { beat: 8, midi: 64, duration: 1, instrument: "whistle", gain: 0.2 },
    ],
  },
  highmarch: {
    id: "highmarch",
    title: "Highmarch",
    description: "Island transition music cue.",
    bpm: 110,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Brassy trumpet fanfare with driving drum
      { beat: 0, midi: 60, duration: 1, instrument: "trumpet", gain: 0.2 },
      { beat: 0, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 1, midi: 62, duration: 1, instrument: "trumpet", gain: 0.2 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Second beat: trumpet fanfare
      { beat: 2, midi: 60, duration: 1, instrument: "trumpet", gain: 0.2 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 2, midi: 62, duration: 1, instrument: "trumpet", gain: 0.2 },
      // Second beat: drum hit
      { beat: 2.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Third beat: trumpet pattern
      { beat: 3, midi: 60, duration: 1, instrument: "trumpet", gain: 0.2 },
      { beat: 3, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 3, midi: 62, duration: 1, instrument: "trumpet", gain: 0.2 },
      // Fourth beat: drum fill
      { beat: 3.5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      // Fifth bar: fanfare continues
      { beat: 4, midi: 60, duration: 1, instrument: "trumpet", gain: 0.2 },
      { beat: 5, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 5, midi: 62, duration: 1, instrument: "trumpet", gain: 0.2 },
      // Sixth bar: same pattern
      { beat: 6, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
      { beat: 7, midi: 60, duration: 1, instrument: "trumpet", gain: 0.2 },
      { beat: 8, midi: null, duration: 0.5, instrument: "drum", gain: 0.2 },
    ],
  },
  lumenfall: {
    id: "lumenfall",
    title: "Lumenfall",
    description: "Island transition music cue.",
    bpm: 92,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Flowing whistle cascade with subtle percussion
      { beat: 0, midi: 69, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 0, midi: 71, duration: 1, instrument: "whistle", gain: 0.2, gainInSeparateVoice: true },
      { beat: 0, midi: 72, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 0, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Second beat: whistle cascade continues
      { beat: 1, midi: 69, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 1, midi: 71, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 1, midi: 72, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 1, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Third beat: whistle pattern
      { beat: 2, midi: 69, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 2, midi: 71, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 2, midi: 72, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 2, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Fourth beat: pattern continues
      { beat: 3, midi: 69, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 3, midi: 71, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 3, midi: 72, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 3, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
      // Fifth bar: cascade pattern
      { beat: 4, midi: 69, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 5, midi: 71, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 6, midi: 72, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 7, midi: 69, duration: 1, instrument: "whistle", gain: 0.2 },
      { beat: 8, midi: null, duration: 0.5, instrument: "drum", gain: 0.15 },
    ],
  },
};