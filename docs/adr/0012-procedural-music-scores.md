# 0012: Procedural music scores with a Morricone palette

- Date: 2026-12-20
- Status: Accepted

## Context

Arborea already ships procedural Web Audio SFX and an ambience bed (ADR 0011). The game needs a few original music cues — intro, death, and others — that match the dark, wind-scoured Vesper Chain tone without shipping audio files or copying any existing score. Research in `docs/research/music.md` covers game-music loops/stingers, adaptive techniques, and the spaghetti-western palette inspired by Ennio Morricone (borrowed as a convention, never as melodies or names).

## Decision

Music is synthesized at runtime from hand-written note data in `src/audio/scores.ts`:

- Five scores: `intro`, `exploration`, `combat`, `death`, `victory`. Loops repeat seamlessly; one-shots can chain into a successor (`next`).
- Instrument palette is **drums and trumpet**, with a **lonesome whistle** for sparse themes and a **twangy electric guitar that pitches in once in a while** (intro swell, exploration riff, combat stabs, victory chords). Death is a solo whistle dirge with one drum thump.
- Notes are authored in beats and scheduled with absolute `AudioContext.currentTime` times; loops schedule the next iteration 200 ms before the boundary, and one-shots crossfade into their `next` score.
- The engine (`src/audio/engine.ts`) gains `playScore`, `stopScore`, and `score` in `snapshot()`. Scores route through the existing `music` bus; mute leaves the score running silently.
- The dev workbench (`dev/audio.html`) gains a Scores section with Play/Stop and a music volume slider.
- The first key press starts the `intro` score, which chains into the looping `exploration` score.

No `.mid` files, samples, or third-party melodies are shipped. All titles, motifs, and note data are original.

## Consequences

### Positive

- Zero audio assets and no licensing/provenance risk; the whole score is a few kilobytes of note data.
- Distinct cues for intro/death/victory plus looping exploration/combat give the game a musical identity from day one.
- The Morricone-inspired palette (whistle, twangy guitar, dramatic brass, character percussion) fits the archipelago's lonely, coastal mood.

### Negative

- Synthesis limits timbral richness: no recorded instruments, reverb tails, or vocal textures.
- Whole-score switching is simpler than vertical layering; intensity changes will need stems later.
- Hand-written note data is verbose for long pieces; a MIDI authoring pipeline may be worth it if scores grow.

## Alternatives considered

- Shipping rendered `.ogg`/`.wav` music — adds assets and licensing questions; rejected for the alpha.
- Using Tone.js or a MIDI synth — unnecessary for five short cues; deferred.
- Copying Morricone melodies or cue names — rejected on originality grounds; only the palette and posture are borrowed.

## Validation

`tests/music.test.ts` covers score shape, transitions, the descending whistle dirge, guitar placement, and engine behaviour (locked until unlock, one-shot clearing, intro→exploration chaining, mute, dispose). `e2e/features/audio.feature` verifies the intro score starts on the first key press. Workbench playtest reported no console errors.
