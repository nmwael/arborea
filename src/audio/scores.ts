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

export const SCORE_INSTRUMENTS: Record<InstrumentName, ScoreInstrument> = {
  whistle: {
    attack: 0.06,
    partials: [
      { ratio: 1, wave: "sine", gain: 1 },
      { ratio: 2.02, wave: "sine", gain: 0.14, detune: 3 },
      { ratio: 3.01, wave: "sine", gain: 0.06 },
    ],
    noise: {
      gain: 0.12,
      filter: { type: "bandpass", frequency: 2600, q: 1.4 },
    },
  },
  trumpet: {
    attack: 0.03,
    partials: [
      { ratio: 1, wave: "sawtooth", gain: 0.8 },
      { ratio: 2, wave: "square", gain: 0.22 },
      { ratio: 3, wave: "sine", gain: 0.12, detune: -5 },
    ],
  },
  guitar: {
    attack: 0.005,
    partials: [
      { ratio: 1, wave: "sawtooth", gain: 0.65, detune: 5 },
      { ratio: 1.004, wave: "sawtooth", gain: 0.3, detune: -7 },
      { ratio: 2, wave: "square", gain: 0.18, detune: 9 },
    ],
  },
  bass: {
    attack: 0.08,
    partials: [
      { ratio: 1, wave: "sine", gain: 1 },
      { ratio: 2, wave: "triangle", gain: 0.28, detune: -5 },
    ],
  },
  drum: {
    attack: 0.004,
    partials: [],
    noise: {
      gain: 1,
      filter: { type: "lowpass", frequency: 140, q: 0.7 },
    },
  },
  rattle: {
    attack: 0.004,
    partials: [],
    noise: {
      gain: 0.6,
      filter: { type: "bandpass", frequency: 1400, q: 0.8 },
    },
  },
};

function n(
  beat: number,
  midi: number | null,
  duration: number,
  instrument: InstrumentName,
  gain?: number,
): ScoreNote {
  return { beat, midi, duration, instrument, gain };
}

const INTRO_NOTES: readonly ScoreNote[] = [
  // Bass: D, Bb, C, D.
  n(0, 38, 3.8, "bass", 0.22),
  n(4, 38, 3.8, "bass", 0.22),
  n(8, 34, 3.8, "bass", 0.22),
  n(12, 34, 3.8, "bass", 0.22),
  n(16, 36, 3.8, "bass", 0.22),
  n(20, 38, 3.8, "bass", 0.22),
  // Sparse drum with a shaker pattern.
  n(0, null, 0.5, "drum", 0.18),
  n(4, null, 0.5, "drum", 0.18),
  n(8, null, 0.5, "drum", 0.18),
  n(12, null, 0.5, "drum", 0.18),
  n(16, null, 0.5, "drum", 0.18),
  n(20, null, 0.5, "drum", 0.18),
  n(0, null, 0.5, "rattle", 0.05),
  n(4, null, 0.5, "rattle", 0.05),
  n(8, null, 0.5, "rattle", 0.05),
  n(12, null, 0.5, "rattle", 0.05),
  n(16, null, 0.5, "rattle", 0.05),
  n(20, null, 0.5, "rattle", 0.05),
  // Lonesome whistle motif: D F G A / F D G A / C A D.
  n(0.5, 62, 3, "whistle", 0.24),
  n(2.5, 65, 1.5, "whistle", 0.2),
  n(4.5, 67, 2.5, "whistle", 0.22),
  n(6, 69, 3.5, "whistle", 0.24),
  n(8.5, 65, 2, "whistle", 0.2),
  n(10.5, 62, 3, "whistle", 0.22),
  n(13, 67, 2.5, "whistle", 0.22),
  n(15.5, 69, 3, "whistle", 0.24),
  n(18, 72, 2.5, "whistle", 0.24),
  n(20.5, 69, 1.5, "whistle", 0.2),
  n(22, 62, 2, "whistle", 0.24),
  // Twangy electric guitar pitches in for the last two bars: C, then D.
  n(16, 48, 3.8, "guitar", 0.12),
  n(16, 55, 3.8, "guitar", 0.1),
  n(20, 50, 3.8, "guitar", 0.12),
  n(20, 57, 3.8, "guitar", 0.1),
];

const EXPLORATION_NOTES: readonly ScoreNote[] = [
  // Walking bass in D Dorian with richer low end.
  n(0, 38, 3.8, "bass", 0.2),
  n(4, 45, 3.8, "bass", 0.2),
  n(8, 36, 3.8, "bass", 0.2),
  n(12, 43, 3.8, "bass", 0.2),
  n(16, 43, 3.8, "bass", 0.2),
  n(20, 38, 3.8, "bass", 0.2),
  n(24, 38, 3.8, "bass", 0.2),
  n(28, 45, 3.8, "bass", 0.2),
  // Kick and shaker groove.
  n(0, null, 0.5, "drum", 0.16),
  n(8, null, 0.5, "drum", 0.16),
  n(16, null, 0.5, "drum", 0.16),
  n(24, null, 0.5, "drum", 0.16),
  n(28, null, 0.5, "drum", 0.16),
  n(4, null, 0.5, "rattle", 0.07),
  n(12, null, 0.5, "rattle", 0.07),
  n(20, null, 0.5, "rattle", 0.07),
  n(28, null, 0.5, "rattle", 0.07),
  // Lonesome whistle melody.
  n(0.5, 62, 1, "whistle", 0.17),
  n(1.5, 65, 1, "whistle", 0.17),
  n(2.5, 67, 1.5, "whistle", 0.17),
  n(4, 69, 2, "whistle", 0.18),
  n(6, 67, 1, "whistle", 0.17),
  n(7, 65, 1, "whistle", 0.17),
  n(8.5, 64, 1, "whistle", 0.17),
  n(9.5, 62, 1.5, "whistle", 0.17),
  n(11, 60, 1, "whistle", 0.17),
  n(12, 62, 2, "whistle", 0.18),
  n(14, 65, 1.5, "whistle", 0.17),
  n(16.5, 67, 1, "whistle", 0.17),
  n(17.5, 69, 1, "whistle", 0.17),
  n(18.5, 71, 1.5, "whistle", 0.18),
  n(20, 69, 2, "whistle", 0.18),
  n(22, 67, 1, "whistle", 0.17),
  n(23, 65, 1, "whistle", 0.17),
  n(24.5, 64, 1, "whistle", 0.17),
  n(25.5, 62, 2, "whistle", 0.18),
  n(28, 60, 1, "whistle", 0.17),
  n(29, 62, 2.5, "whistle", 0.18),
  // Twangy electric guitar riff in the back half: G chugs then D chugs.
  n(16, 43, 0.8, "guitar", 0.13),
  n(16, 50, 0.8, "guitar", 0.1),
  n(17.5, 43, 0.8, "guitar", 0.13),
  n(17.5, 50, 0.8, "guitar", 0.1),
  n(19, 43, 0.8, "guitar", 0.13),
  n(19, 50, 0.8, "guitar", 0.1),
  n(20.5, 43, 0.8, "guitar", 0.13),
  n(20.5, 50, 0.8, "guitar", 0.1),
  n(22, 43, 0.8, "guitar", 0.13),
  n(22, 50, 0.8, "guitar", 0.1),
  n(23.5, 43, 0.8, "guitar", 0.13),
  n(23.5, 50, 0.8, "guitar", 0.1),
  n(25, 38, 0.8, "guitar", 0.13),
  n(25, 45, 0.8, "guitar", 0.1),
  n(26.5, 38, 0.8, "guitar", 0.13),
  n(26.5, 45, 0.8, "guitar", 0.1),
  n(28, 38, 0.8, "guitar", 0.13),
  n(28, 45, 0.8, "guitar", 0.1),
  n(29.5, 38, 0.8, "guitar", 0.13),
  n(29.5, 45, 0.8, "guitar", 0.1),
];

const COMBAT_NOTES: readonly ScoreNote[] = [
  // Low root ostinato: D, Bb, C, D.
  n(0, 38, 0.8, "bass", 0.24),
  n(1.5, 38, 0.8, "bass", 0.24),
  n(3, 38, 0.8, "bass", 0.24),
  n(4, 38, 0.8, "bass", 0.24),
  n(5.5, 38, 0.8, "bass", 0.24),
  n(7, 38, 0.8, "bass", 0.24),
  n(8, 34, 0.8, "bass", 0.24),
  n(9.5, 34, 0.8, "bass", 0.24),
  n(11, 34, 0.8, "bass", 0.24),
  n(12, 34, 0.8, "bass", 0.24),
  n(13.5, 34, 0.8, "bass", 0.24),
  n(15, 34, 0.8, "bass", 0.24),
  n(16, 36, 0.8, "bass", 0.24),
  n(17.5, 36, 0.8, "bass", 0.24),
  n(19, 36, 0.8, "bass", 0.24),
  n(20, 36, 0.8, "bass", 0.24),
  n(21.5, 36, 0.8, "bass", 0.24),
  n(23, 36, 0.8, "bass", 0.24),
  n(24, 38, 0.8, "bass", 0.24),
  n(25.5, 38, 0.8, "bass", 0.24),
  n(27, 38, 0.8, "bass", 0.24),
  n(28, 38, 0.8, "bass", 0.24),
  n(29.5, 38, 0.8, "bass", 0.24),
  n(31, 38, 0.8, "bass", 0.24),
  // Dramatic trumpet motif in D minor with fuller partials.
  n(0, 62, 0.5, "trumpet", 0.2),
  n(1, 65, 0.5, "trumpet", 0.2),
  n(2, 67, 0.5, "trumpet", 0.2),
  n(3, 69, 0.8, "trumpet", 0.22),
  n(4, 70, 0.5, "trumpet", 0.2),
  n(5, 69, 0.5, "trumpet", 0.2),
  n(6, 67, 0.8, "trumpet", 0.22),
  n(7, 65, 0.8, "trumpet", 0.22),
  n(8, 62, 0.5, "trumpet", 0.2),
  n(9, 65, 0.5, "trumpet", 0.2),
  n(10, 67, 0.5, "trumpet", 0.2),
  n(11, 69, 0.8, "trumpet", 0.22),
  n(12, 72, 0.5, "trumpet", 0.2),
  n(13, 70, 0.5, "trumpet", 0.2),
  n(14, 69, 0.8, "trumpet", 0.22),
  n(15, 67, 0.8, "trumpet", 0.22),
  n(16, 64, 0.5, "trumpet", 0.2),
  n(17, 67, 0.5, "trumpet", 0.2),
  n(18, 69, 0.8, "trumpet", 0.22),
  n(19, 72, 0.8, "trumpet", 0.22),
  n(20, 70, 0.5, "trumpet", 0.2),
  n(21, 69, 0.5, "trumpet", 0.2),
  n(22, 67, 0.8, "trumpet", 0.22),
  n(23, 64, 0.8, "trumpet", 0.22),
  n(24, 62, 0.5, "trumpet", 0.2),
  n(25, 65, 0.5, "trumpet", 0.2),
  n(26, 69, 0.5, "trumpet", 0.2),
  n(27, 74, 0.8, "trumpet", 0.22),
  n(28, 72, 0.5, "trumpet", 0.2),
  n(29, 70, 0.5, "trumpet", 0.2),
  n(30, 69, 0.8, "trumpet", 0.22),
  n(31, 62, 0.8, "trumpet", 0.22),
  // Electric guitar power-chord stabs: D, Bb, C, D.
  n(0, 38, 0.6, "guitar", 0.14),
  n(0, 45, 0.6, "guitar", 0.11),
  n(3, 38, 0.6, "guitar", 0.14),
  n(3, 45, 0.6, "guitar", 0.11),
  n(4, 38, 0.6, "guitar", 0.14),
  n(4, 45, 0.6, "guitar", 0.11),
  n(7, 38, 0.6, "guitar", 0.14),
  n(7, 45, 0.6, "guitar", 0.11),
  n(8, 34, 0.6, "guitar", 0.14),
  n(8, 41, 0.6, "guitar", 0.11),
  n(11, 34, 0.6, "guitar", 0.14),
  n(11, 41, 0.6, "guitar", 0.11),
  n(12, 34, 0.6, "guitar", 0.14),
  n(12, 41, 0.6, "guitar", 0.11),
  n(15, 34, 0.6, "guitar", 0.14),
  n(15, 41, 0.6, "guitar", 0.11),
  n(16, 36, 0.6, "guitar", 0.14),
  n(16, 43, 0.6, "guitar", 0.11),
  n(19, 36, 0.6, "guitar", 0.14),
  n(19, 43, 0.6, "guitar", 0.11),
  n(20, 36, 0.6, "guitar", 0.14),
  n(20, 43, 0.6, "guitar", 0.11),
  n(23, 36, 0.6, "guitar", 0.14),
  n(23, 43, 0.6, "guitar", 0.11),
  n(24, 38, 0.6, "guitar", 0.14),
  n(24, 45, 0.6, "guitar", 0.11),
  n(27, 38, 0.6, "guitar", 0.14),
  n(27, 45, 0.6, "guitar", 0.11),
  n(28, 38, 0.6, "guitar", 0.14),
  n(28, 45, 0.6, "guitar", 0.11),
  n(31, 38, 0.6, "guitar", 0.14),
  n(31, 45, 0.6, "guitar", 0.11),
  // Driving drum and offbeat rattle.
  ...Array.from({ length: 32 }, (_, beat) => n(beat, null, 0.35, "drum", 0.18)),
  ...Array.from({ length: 8 }, (_, bar) => [
    n(bar * 4 + 0.5, null, 0.3, "rattle", 0.06),
    n(bar * 4 + 2.5, null, 0.3, "rattle", 0.06),
  ]).flat(),
];

const DEATH_NOTES: readonly ScoreNote[] = [
  // Low D and A drone, moving to Bb.
  n(0, 38, 15.5, "bass", 0.18),
  n(0, 45, 15.5, "bass", 0.09),
  n(8, 46, 7.5, "bass", 0.1),
  // Solo whistle dirge: A G F D / C A D.
  n(0.5, 69, 2.5, "whistle", 0.22),
  n(2.5, 67, 2.5, "whistle", 0.19),
  n(4.5, 65, 2.5, "whistle", 0.19),
  n(6.5, 62, 3.5, "whistle", 0.22),
  n(9.5, 60, 2.5, "whistle", 0.18),
  n(11.5, 57, 2.5, "whistle", 0.17),
  n(13.5, 50, 2.5, "whistle", 0.2),
  // One drum thump to close.
  n(12.5, null, 0.5, "drum", 0.12),
  n(13, null, 1, "drum", 0.22),
];

const VICTORY_NOTES: readonly ScoreNote[] = [
  // Bass: D, G, A, D.
  n(0, 38, 3.8, "bass", 0.2),
  n(4, 43, 3.8, "bass", 0.2),
  n(8, 45, 3.8, "bass", 0.2),
  n(12, 38, 3.8, "bass", 0.2),
  // Drum and shaker.
  n(0, null, 0.5, "drum", 0.18),
  n(4, null, 0.5, "drum", 0.18),
  n(8, null, 0.5, "drum", 0.18),
  n(12, null, 0.5, "drum", 0.18),
  n(2, null, 0.5, "rattle", 0.08),
  n(6, null, 0.5, "rattle", 0.08),
  n(10, null, 0.5, "rattle", 0.08),
  n(14, null, 0.5, "rattle", 0.08),
  // Trumpet fanfare in D major: D F# G A / B A F# E / D.
  n(0, 62, 1.5, "trumpet", 0.25),
  n(1.5, 66, 1.5, "trumpet", 0.22),
  n(3, 67, 1, "trumpet", 0.22),
  n(4, 69, 2, "trumpet", 0.25),
  n(6, 71, 1.5, "trumpet", 0.23),
  n(7.5, 69, 1, "trumpet", 0.2),
  n(8.5, 66, 1.5, "trumpet", 0.22),
  n(10, 64, 1.5, "trumpet", 0.2),
  n(12, 62, 3.5, "trumpet", 0.25),
  // Electric guitar chords: D, G, A, D.
  n(0, 50, 3.8, "guitar", 0.13),
  n(0, 57, 3.8, "guitar", 0.11),
  n(4, 43, 3.8, "guitar", 0.13),
  n(4, 50, 3.8, "guitar", 0.11),
  n(8, 45, 3.8, "guitar", 0.13),
  n(8, 52, 3.8, "guitar", 0.11),
  n(12, 50, 3.8, "guitar", 0.13),
  n(12, 57, 3.8, "guitar", 0.11),
];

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
  // Island transition cues — Ennio Morricone–inspired: wide space, a lone
  // lead voice over a slow drone, sparse percussion, long unresolved tails.
  saltwatch: {
    id: "saltwatch",
    title: "Saltwatch",
    description:
      "Fog and tide gauges: a lone whistle over a low D drone, distant drum tolls, one mournful answer phrase.",
    bpm: 66,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Drone bass: D2 held through the first half.
      n(0, 38, 15, "bass", 0.16),
      n(16, 41, 8, "bass", 0.14),
      // Distant bell-like tolls.
      n(0, null, 1, "drum", 0.14),
      n(8, null, 1, "drum", 0.12),
      // Whistle motif: rises, hangs, then sinks — Morricone space.
      n(1, 62, 3, "whistle", 0.22),
      n(4.5, 65, 2, "whistle", 0.2),
      n(7, 64, 4, "whistle", 0.22),
      n(12, 62, 3, "whistle", 0.2),
      n(15.5, 60, 4, "whistle", 0.18),
      // Answer phrase enters low and soft.
      n(20, 58, 3, "whistle", 0.16),
      n(23.5, 60, 5, "whistle", 0.18),
    ],
  },
  thornhollow: {
    id: "thornhollow",
    title: "Thornhollow",
    description:
      "Feral greenhouse: plucked guitar figures under a swelling whistle, briars closing with a rattle shimmer.",
    bpm: 76,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Plucked guitar ostinato: A minor turn.
      n(0, 45, 0.9, "guitar", 0.14),
      n(2, 48, 0.9, "guitar", 0.13),
      n(4, 45, 0.9, "guitar", 0.14),
      n(6, 50, 0.9, "guitar", 0.13),
      n(8, 45, 0.9, "guitar", 0.14),
      n(10, 48, 0.9, "guitar", 0.13),
      n(12, 52, 0.9, "guitar", 0.14),
      n(14, 50, 0.9, "guitar", 0.13),
      // Swelling whistle line floats above.
      n(0.5, 69, 3, "whistle", 0.18),
      n(4, 72, 3, "whistle", 0.2),
      n(8, 71, 4, "whistle", 0.2),
      n(12.5, 69, 2, "whistle", 0.17),
      n(15, 67, 4, "whistle", 0.18),
      // Rattle shimmer closes the path behind the party.
      n(6, null, 0.4, "rattle", 0.06),
      n(10, null, 0.4, "rattle", 0.06),
      n(14, null, 0.6, "rattle", 0.08),
      n(17, null, 0.8, "rattle", 0.09),
    ],
  },
  emberfall: {
    id: "emberfall",
    title: "Emberfall",
    description:
      "The mountain's slow heartbeat: hammer-like drums, low trumpet calls, vent bursts of noise.",
    bpm: 54,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Forge hammers: two-beat pulse on the drum.
      n(0, null, 0.7, "drum", 0.2),
      n(2, null, 0.7, "drum", 0.16),
      n(4, null, 0.7, "drum", 0.2),
      n(6, null, 0.7, "drum", 0.16),
      n(8, null, 0.7, "drum", 0.2),
      n(10, null, 0.7, "drum", 0.16),
      n(12, null, 0.7, "drum", 0.2),
      n(14, null, 0.7, "drum", 0.16),
      // Low drone under it all.
      n(0, 33, 14, "bass", 0.18),
      n(15, 36, 10, "bass", 0.15),
      // Trumpet calls from the cone, spaced like echoes.
      n(1, 58, 2, "trumpet", 0.2),
      n(6, 60, 2, "trumpet", 0.18),
      n(9, 62, 3, "trumpet", 0.2),
      n(14, 60, 2, "trumpet", 0.17),
      n(17, 58, 4, "trumpet", 0.18),
      // Vent burst: one long rattle swell.
      n(12, null, 3, "rattle", 0.1),
    ],
  },
  stillmere: {
    id: "stillmere",
    title: "Stillmere",
    description:
      "Bells under black water: slow dripping rattle, submerged drone, a whistle surfacing far away.",
    bpm: 48,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Water lapping: scattered soft drips.
      n(0, null, 0.3, "rattle", 0.05),
      n(2.5, null, 0.3, "rattle", 0.04),
      n(5, null, 0.3, "rattle", 0.05),
      n(7, null, 0.3, "rattle", 0.04),
      n(10, null, 0.3, "rattle", 0.05),
      n(13, null, 0.3, "rattle", 0.04),
      n(16, null, 0.3, "rattle", 0.05),
      // Submerged drone: the cloister sits below.
      n(0, 31, 12, "bass", 0.2),
      n(12, 34, 14, "bass", 0.18),
      // Drowned bells: low soft thuds from below.
      n(4, null, 1.2, "drum", 0.14),
      n(12, null, 1.2, "drum", 0.12),
      n(19, null, 1.2, "drum", 0.1),
      // A whistle surfaces once, then is gone.
      n(6, 63, 4, "whistle", 0.16),
      n(11, 61, 5, "whistle", 0.14),
      n(18, 59, 6, "whistle", 0.13),
    ],
  },
  bonegate: {
    id: "bonegate",
    title: "Bonegate",
    description:
      "Wind sorts the dust: a thin whistling wind line, gates groaning shut, names changing in the frost.",
    bpm: 44,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Wind: long breathy rattle sweeps.
      n(0, null, 5, "rattle", 0.07),
      n(6, null, 4, "rattle", 0.06),
      n(11, null, 5, "rattle", 0.07),
      n(17, null, 6, "rattle", 0.08),
      // Frozen drone, Bb — the necropolis holds its breath.
      n(0, 34, 14, "bass", 0.18),
      n(15, 32, 12, "bass", 0.17),
      // Gate thuds: each one seals something.
      n(4, null, 0.8, "drum", 0.18),
      n(9, null, 0.8, "drum", 0.16),
      n(14, null, 0.8, "drum", 0.18),
      n(20, null, 1, "drum", 0.2),
      // A frost whistle, brittle and high.
      n(2, 70, 3, "whistle", 0.14),
      n(8, 68, 3, "whistle", 0.13),
      n(13, 66, 4, "whistle", 0.14),
      n(19, 65, 5, "whistle", 0.13),
    ],
  },
  glassharbor: {
    id: "glassharbor",
    title: "Glassharbor",
    description:
      "Paving that echoes a beat too early: glassy whistle pairs, stranded-hull drone, steps answered before they fall.",
    bpm: 84,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Echo structure: a phrase, then its ghost a beat late, softer.
      n(0, 64, 1.5, "whistle", 0.2),
      n(1.5, 64, 1.5, "whistle", 0.08),
      n(3, 66, 1.5, "whistle", 0.2),
      n(4.5, 66, 1.5, "whistle", 0.08),
      n(6, 67, 2, "whistle", 0.2),
      n(8, 67, 2, "whistle", 0.08),
      // Ghost answer descending.
      n(10, 66, 1.5, "whistle", 0.16),
      n(11.5, 66, 1.5, "whistle", 0.06),
      n(13, 64, 2, "whistle", 0.16),
      n(15, 62, 3, "whistle", 0.15),
      // Harbor drone: the drained sea, A.
      n(0, 45, 8, "bass", 0.18),
      n(8, 43, 8, "bass", 0.16),
      // Hull creaks: soft drum ticks.
      n(4, null, 0.4, "drum", 0.1),
      n(12, null, 0.4, "drum", 0.1),
    ],
  },
  mournhaven: {
    id: "mournhaven",
    title: "Mournhaven",
    description:
      "The horizon folds: a bass drone that never resolves, stars going out one by one, the keep's patient light.",
    bpm: 40,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // The long descent: drone steps down, never arrives.
      n(0, 33, 8, "bass", 0.22),
      n(8, 32, 8, "bass", 0.21),
      n(16, 31, 10, "bass", 0.2),
      // Stars vanishing: single high whistle pings, each quieter.
      n(1, 74, 1.5, "whistle", 0.16),
      n(5, 72, 1.5, "whistle", 0.13),
      n(9, 71, 1.5, "whistle", 0.11),
      n(13, 69, 2, "whistle", 0.09),
      n(17, 68, 3, "whistle", 0.07),
      // The keep's heartbeat: slow, patient, close.
      n(4, null, 1, "drum", 0.16),
      n(12, null, 1, "drum", 0.14),
      n(19, null, 1.2, "drum", 0.13),
    ],
  },
  briarwick: {
    id: "briarwick",
    title: "Briarwick",
    description:
      "Hedges rustle at dusk: a market whistle tune, hedge inn guitar, the ditch mushrooms waiting for first light.",
    bpm: 96,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Wry market tune: the whistle wanders through D minor.
      n(0, 62, 1, "whistle", 0.2),
      n(1, 65, 1, "whistle", 0.2),
      n(2, 67, 1.5, "whistle", 0.22),
      n(3.5, 65, 1, "whistle", 0.18),
      n(5, 62, 1.5, "whistle", 0.2),
      n(7, 60, 2, "whistle", 0.18),
      n(9, 62, 1, "whistle", 0.2),
      n(10, 60, 1, "whistle", 0.18),
      n(11, 58, 3, "whistle", 0.2),
      // Hedge inn guitar: warm chugs under the tune.
      n(0, 50, 1.8, "guitar", 0.11),
      n(4, 48, 1.8, "guitar", 0.11),
      n(8, 50, 1.8, "guitar", 0.11),
      n(12, 45, 1.8, "guitar", 0.12),
      // Dusk settles: soft drum on the beat.
      n(2, null, 0.4, "drum", 0.12),
      n(6, null, 0.4, "drum", 0.12),
      n(10, null, 0.4, "drum", 0.12),
      n(14, null, 0.5, "drum", 0.13),
    ],
  },
  highmarch: {
    id: "highmarch",
    title: "Highmarch",
    description:
      "Three walls, one gate: a foundry-march trumpet over marching drum, curfew bells, the queue that never ends.",
    bpm: 116,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Marching drum: relentless foundry pulse.
      ...Array.from({ length: 28 }, (_, beat) =>
        n(beat, null, 0.4, "drum", beat % 4 === 0 ? 0.2 : 0.14),
      ),
      // Curfew bell overhead.
      n(0, null, 1, "rattle", 0.1),
      n(14, null, 1, "rattle", 0.1),
      // Trumpet march: brass through the stacks, steady and close.
      n(0, 58, 1.5, "trumpet", 0.22),
      n(2, 60, 1.5, "trumpet", 0.22),
      n(4, 62, 2, "trumpet", 0.24),
      n(6.5, 60, 1.5, "trumpet", 0.2),
      n(8, 58, 1.5, "trumpet", 0.22),
      n(10, 55, 1.5, "trumpet", 0.2),
      n(12, 57, 2, "trumpet", 0.22),
      n(14.5, 58, 3, "trumpet", 0.22),
      // Iron bass beneath it: the council wall.
      n(0, 34, 7, "bass", 0.2),
      n(8, 33, 7, "bass", 0.2),
      n(16, 34, 7, "bass", 0.2),
    ],
  },
  lumenfall: {
    id: "lumenfall",
    title: "Lumenfall",
    description:
      "Lanterns over canals: rippling whistle arpeggios, barge-passing bass, reflections walking beside their owners.",
    bpm: 88,
    beatsPerBar: 4,
    bars: 8,
    loop: false,
    notes: [
      // Water ripple: a gentle ascending arpeggio, repeated with variation.
      n(0, 62, 1, "whistle", 0.18),
      n(1, 65, 1, "whistle", 0.18),
      n(2, 69, 1, "whistle", 0.2),
      n(3, 72, 1.5, "whistle", 0.2),
      n(4.5, 69, 1, "whistle", 0.18),
      n(5.5, 65, 1, "whistle", 0.16),
      n(6.5, 62, 2, "whistle", 0.18),
      // Second ripple, a third higher — the night market wakes.
      n(8, 64, 1, "whistle", 0.18),
      n(9, 67, 1, "whistle", 0.18),
      n(10, 71, 1, "whistle", 0.2),
      n(11, 74, 1.5, "whistle", 0.2),
      n(12.5, 71, 1, "whistle", 0.18),
      n(13.5, 67, 1, "whistle", 0.16),
      n(14.5, 64, 2, "whistle", 0.17),
      // Reflections: the same line, half a bar later, softer.
      n(2, 69, 1, "whistle", 0.06),
      n(10, 71, 1, "whistle", 0.06),
      // Barge bass glides under the canals.
      n(0, 45, 7, "bass", 0.18),
      n(8, 43, 8, "bass", 0.17),
      // Cutler's wheel: fine rattle sparkle.
      n(3, null, 0.3, "rattle", 0.05),
      n(7, null, 0.3, "rattle", 0.05),
      n(11, null, 0.3, "rattle", 0.05),
      n(15, null, 0.4, "rattle", 0.06),
    ],
  },
};

export function scoreDurationSeconds(score: ScoreDef): number {
  return (score.bars * score.beatsPerBar * 60) / score.bpm;
}

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}