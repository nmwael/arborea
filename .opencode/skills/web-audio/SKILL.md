---
name: Web Audio
description: Add original procedural Web Audio SFX, ambience, and music with autoplay-safe unlocking and volume control. Use for any audio work.
---

# Web Audio

## When to use

Use this skill for footsteps, doors, combat hits, spell casts, dungeon ambience, music beds, mute controls, or audio state management.

## Steps

1. Design the sound as an event name first, such as `footstep:stone` or `door:open`, so `director` can call it from `src/main.ts`.
2. Create the `AudioContext` lazily and resume it on the first user gesture to satisfy browser autoplay rules.
3. Route sounds through a master gain plus separate `sfx`, `ambience`, and `music` buses.
4. Prefer short oscillator/noise envelopes over external samples. Keep all audio original. When a recorded-sounding SFX or ambience bed is wanted, generate an original one with the `gpu-inference` skill (`gpu-api.py sfx` / `audio`: 8-bit 22.05 kHz Amiga-style, loopable, with a recipe) rather than importing third-party samples.
5. Stop and disconnect finished nodes; do not leak oscillators or gain nodes.
6. Expose mute and volume setters, and persist preferences if a storage helper already exists.
7. Degrade gracefully when Web Audio is unavailable: the game must still run silently.
8. Ask `qa` to verify that no autoplay warnings appear in the browser console.

## Success criteria

- No console autoplay errors.
- Volume and mute work without reloading.
- Nodes are cleaned up after playback.
- No copyrighted or third-party samples are introduced.
