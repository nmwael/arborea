# 0011: Procedural Web Audio for sound and music

- Date: 2026-12-20
- Status: Accepted

## Context

Arborea needs basic, fully original sound effects and a music/ambience bed for the browser alpha. Research in `docs/research/audio-basics.md` confirmed that browsers do not play MIDI files natively, Web MIDI is for hardware devices, and the Web Audio API is available in every supported desktop browser. The alpha must not add audio files, licensing questions, or autoplay console errors.

## Decision

All sound is synthesized at runtime with the Web Audio API in `src/audio/`:

- `src/audio/specs.ts` holds quiet, short oscillator/noise recipes for every event, including general combat sounds (`combat:swing`, `combat:hit`, `combat:block`, `combat:fall`) that are not tied to specific weapons or spells.
- `src/audio/engine.ts` exposes `createAudioEngine()` with `unlock`, `play`, `setMuted`, `setVolume`, `startAmbience`, `stopAmbience`, `dispose`, and `snapshot`. It creates the `AudioContext` lazily on the first user gesture, routes through master/sfx/ambience/music buses, caches noise buffers, disconnects finished nodes, and degrades silently when Web Audio is unavailable.
- The HUD adds a keyboard-focusable sound chip (`N` toggles mute) that announces state in text (`on` / `off`) and via `aria-label`, not colour alone.
- One sparse original ambience bed plays after unlock: two detuned low drones through a low-pass filter plus filtered noise "hush", faded in and out with the mute state.

No `.mid` files or audio assets are shipped. MIDI remains optional as an offline authoring format only.

## Consequences

### Positive

- Zero audio assets, zero runtime dependencies, tiny bundle growth, and no sample licensing or provenance risk.
- Every event has a typed name and unit-tested spec; tests inject a fake `AudioContext` to verify unlock, mute, ambience, and graceful degradation.
- Combat sound vocabulary is general, so future weapons and spells can reuse it without new assets.

### Negative

- Sound design is limited to synthesis: no recorded instruments or voice.
- A `N` key and HUD chip are added to an already compact HUD; the chip must stay readable at small viewports.
- The lookahead ambience loop is intentionally minimal; richer music needs a scheduler and composition data later.

## Alternatives considered

- Shipping `.mid` or rendered `.wav`/`.ogg` files — adds assets, licensing/provenance tracking, and a MIDI parser/synth; rejected for the alpha.
- Using a library such as Tone.js or ZzFX — convenient, but unnecessary for a handful of simple events and one drone; deferred until music becomes more complex.
- Web MIDI hardware support — irrelevant to single-player sound and inconsistently supported; rejected.

## Validation

Unit tests in `tests/audio.test.ts` cover event specs, volume clamping, unlock gating, noise events, mute/ambience, unavailable contexts, and dispose. Gherkin scenarios in `e2e/features/audio.feature` verify sound stays locked until the first key press, ambience starts, and `N` mutes/unmutes with HUD text. Playtest at `/arborea/` reported no console or network errors.
