# Music research — scores, instruments, and the Morricone influence

Status: implemented in `src/audio/scores.ts` and `src/audio/engine.ts` (see ADR 0012). Date: 2026-12-20. Scope: original procedural music for Arborea's browser alpha, with a spaghetti-western colour palette inspired by Ennio Morricone's film scores.

## TL;DR

- Game music is usually **loops plus stingers**: a looping bed for a state, plus short one-shot cues for transitions (intro, death, victory).
- Adaptive music adds **vertical layering** (fade stems in/out) and **horizontal resequencing** (switch segments at musical boundaries). The alpha keeps it simple: whole-score switches, no mid-loop layer changes.
- The colour palette is **drums and trumpet**, with a **lonesome whistle** for the sparse themes and a **twangy electric guitar that pitches in once in a while**.
- Everything is synthesized with the Web Audio API from hand-written note data. No audio files, no MIDI at runtime, no copied melodies.

## What game music does

| Technique | What it is | Used in the alpha? |
| --- | --- | --- |
| Loop | A segment that repeats seamlessly while a state lasts (exploration, combat). | Yes: `exploration` and `combat` loop. |
| Stinger | A short one-shot cue for a moment (death, victory, discovery). | Yes: `intro`, `death`, `victory`. |
| Vertical layering | Multiple stems play in sync; the game fades layers in/out to change intensity. | Not yet; the music bus could host stems later. |
| Horizontal resequencing | The game chooses which segment plays next at a safe boundary. | Partial: `intro` and `victory` chain into `exploration` via `next`. |
| Leitmotif | A short recurring melody tied to a place, person, or idea. | Yes: the Vesper motif (D–F–G–A) appears in intro, exploration, death, and combat. |
| Dynamic contrast | Quiet, sparse sections against huge brass/percussion hits. | Yes: death is a solo whistle; combat is full drums, trumpet, and guitar. |

Sources: adaptive-music overviews (spatial9.ai, wearethemusicmakers.co, starchild.music), MDN "Creating and sequencing audio", web.dev "A tale of two clocks".

## The Morricone influence (as a convention, not copied content)

Ennio Morricone's spaghetti-western scores are a strong reference for a dark, coastal, wind-scoured archipelago. We borrow the **palette and posture**, never melodies, titles, or cues:

- **Lonesome lead:** a solo whistle or trumpet carrying a simple, memorable motif over a sparse bed. The intro and death cues use this.
- **Twangy electric guitar:** bright, slightly detuned, "slap-echo" guitar that appears **once in a while** rather than throughout — a riff in the back half of exploration, power-chord stabs in combat, chords under the victory fanfare, and a swell in the intro's last two bars.
- **Dramatic brass:** trumpet fanfares and stabs with wide intervals, used for combat and victory.
- **Percussion as character:** galloping or heartbeat drums, whip-crack shakers/rattles, and single deep thumps instead of a full kit.
- **Space and drone:** long low notes and silence between phrases; the death cue is mostly drone and one whistle line.
- **Wide dynamic range:** the alpha keeps music quiet under the ambience bed; the workbench music slider defaults to 70.

Originality check: no Morricone melody, title, character, or cue name is reused. "Vesper motif", "The Vesper Chain", "Salt on the Wind", "The Bell Answers", "The Tide Goes Out", and "The Bell Holds" are original. The whistle/guitar/brass/drums combination is a genre convention, recorded as such.

## Instruments

All instruments are synthesized from oscillators and filtered noise in `SCORE_INSTRUMENTS`:

| Instrument | Synthesis | Role |
| --- | --- | --- |
| `whistle` | Sine fundamental + soft upper partials + band-passed breath noise | Lonesome lead in intro, exploration, death |
| `trumpet` | Sawtooth + square + sine partials | Dramatic brass in combat and victory |
| `guitar` | Two detuned sawtooths + square (twangy beating) | Electric guitar pitching in occasionally |
| `bass` | Sine + triangle sub | Foundation drone/walk |
| `drum` | Low-passed noise burst | Kick/thump |
| `rattle` | Band-passed noise burst | Shaker/whip crack |

## The scores

| Score | Title | Mood | Form | Key/tempo | Leads |
| --- | --- | --- | --- | --- | --- |
| `intro` | The Vesper Chain | Title cue, sparse and windswept | One-shot → `exploration` | D minor, 66 BPM, 6 bars | Whistle motif, guitar swell |
| `exploration` | Salt on the Wind | Outdoor walk, lonesome but moving | Loop | D Dorian, 84 BPM, 8 bars | Whistle melody, guitar riff |
| `combat` | The Bell Answers | Tense, galloping | Loop | D minor, 112 BPM, 8 bars | Trumpet figure, guitar stabs, drums |
| `death` | The Tide Goes Out | Somber, final | One-shot | D minor → B♭, 66 BPM, 4 bars | Solo whistle dirge, one thump |
| `victory` | The Bell Holds | Brief, warm resolution | One-shot → `exploration` | D major, 96 BPM, 4 bars | Trumpet fanfare, guitar chords |

The Vesper motif (D–F–G–A, answered by F–D–G–A and C–A–D) ties the cues together: whistle in intro/exploration/death, trumpet in combat/victory.

## Scheduling

The engine schedules whole scores with absolute `AudioContext.currentTime` times, converted from beats (`60 / bpm`):

- `playScore(name)` cuts the current score with a short fade and starts the new one after a 50 ms lead-in.
- Loops schedule the next iteration 200 ms before the boundary so the seam is exact; one-shots with `next` crossfade into their successor at the boundary.
- Every note creates its own oscillator/gain (or noise source) and disconnects on `onended`; stopped scores cut their sources and disconnect the score bus.
- Mute leaves the score running silently (master gain is 0); unmute restores it without restarting.
- Without Web Audio, `playScore`/`stopScore` are no-ops and the game runs silently.

## Verification

- `tests/music.test.ts`: score shape (beats, bars, tempo, note ranges, instrument names), distinct roles and safe `next` transitions, descending whistle dirge, guitar appears in intro/exploration/combat/victory but not death, and engine behaviour (locked until unlock, one-shot clears, intro chains to exploration, mute keeps score, dispose).
- `e2e/features/audio.feature`: the first key press starts the intro score (`window.__arborea.snapshot().audio.score === "intro"`).
- Workbench: `http://localhost:5173/dev/audio.html` has a Scores section with Play/Stop and a music volume slider.
- Playtest: no console errors; intro plays after unlock and chains into the exploration loop.

## Future work

- Vertical layering: split exploration into bass/drums/whistle/guitar stems and fade the guitar in/out by island or hazard.
- Island instrumentation: swap the whistle for a reed or bell on Stillmere/Bonegate, add ash-drum on Emberfall.
- Day/night variants: slower tempo or minor→dorian shift at dusk.
- Combat intensity: add a second drum layer when an enemy is adjacent.
- Optional MIDI authoring pipeline (offline only) if scores outgrow hand-written note arrays.
