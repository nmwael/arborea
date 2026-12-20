# Audio basics research — SFX, music, and MIDI in 2026

Status: implemented in `src/audio/` (see ADR 0011 and `docs/research/audio-basics.md`). Date: 2026-12-20. Scope: the smallest useful, fully original sound and music layer for Arborea's browser alpha.

## TL;DR

- **Yes, MIDI still exists.** MIDI 1.0 is still the dominant studio format; MIDI 2.0 (introduced in 2020) is a backward-compatible extension that is being adopted gradually. Standard MIDI Files (`.mid`) are still widely used.
- For a browser game, **do not ship `.mid` files or depend on MIDI hardware**. Browsers do not play MIDI files natively, and Web MIDI is for connecting physical devices, not for making game music.
- Use the **Web Audio API** with a tiny procedural engine: oscillators, filtered noise, gain envelopes, and a lookahead note scheduler. Zero audio files, zero dependencies, fully original.
- MIDI is useful only as an optional **authoring** format if someone wants to compose in a DAW and export note data. For the alpha, hand-written note arrays in TypeScript are simpler.

## Does MIDI still exist?

Yes. Two related things share the name:

| Thing | Status in 2026 | Relevance to Arborea |
| --- | --- | --- |
| MIDI 1.0 protocol | Everywhere; still the default for keyboards, DAWs, and `.mid` files. | Not needed at runtime. |
| MIDI 2.0 | Extension of MIDI 1.0 with higher-resolution velocity/controllers, per-note expression, Universal MIDI Packet (UMP), and MIDI-CI Profiles. Adopted gradually; MIDI 1.0 remains valid and compatible. | Not needed for a basic alpha; overkill for our sound design. |
| Standard MIDI File (`.mid`, SMF 1.0) | Still widely supported for exchanging notes between tools. SMF2 container work is ongoing. | Useful only as an optional way to author melodies. |
| Web MIDI API | Chromium browsers support it (with permission); Firefox supports it with a permission add-on; Safari support is limited/inconsistent. Requires a secure context. | Not needed; we are not supporting MIDI controllers. |

Sources: MIDI Association "The State of MIDI 2.0" update (Feb 2026); MDN Web MIDI API; Can I use / browser support notes. See links below.

## What browsers give us for game audio

The **Web Audio API** is built into all current desktop browsers and is the right tool for basic game sound:

- `OscillatorNode` for sine, square, triangle, sawtooth, and custom periodic waves.
- `AudioBufferSourceNode` + procedurally filled buffers for noise (footsteps, wind, bell strikes).
- `BiquadFilterNode` for low-pass/band-pass shaping.
- `GainNode` + `AudioParam` ramps for attack/release envelopes.
- `AudioContext.currentTime` for sample-accurate scheduling.

Important constraints:

- **Autoplay policy:** browsers keep an `AudioContext` suspended until a user gesture. Create it lazily and call `resume()` on the first key press or click.
- **No native `.mid` playback:** a MIDI file is instructions, not audio; playing it would require a parser, a synth, and an instrument map. Not worth it for the alpha.
- **No external samples needed:** procedural synthesis keeps the build tiny and avoids licensing/provenance issues.
- **Degrade silently:** if Web Audio is unavailable or fails, the game must still run without console errors.

## Recommended approach for the alpha

### Architecture

Follow the existing `web-audio` skill:

- `src/audio/` owns a small typed audio engine; `src/main.ts` calls event names.
- One master gain with separate `sfx`, `ambience`, and `music` buses.
- Create the `AudioContext` lazily; unlock/resume on the first user gesture.
- Expose `setMuted(boolean)` and `setVolume(bus, value)`; keep preferences in memory for now.
- Stop and disconnect short-lived nodes after playback; keep the ambience/music graph minimal.
- No audio files in `public/audio/` for the first pass unless a real limitation appears.

### Very basic sound effects

Start with a small event vocabulary:

| Event | Sound sketch | Synthesis |
| --- | --- | --- |
| `ui:confirm` | Soft brass tick | Short triangle/sine blip, 600→500 Hz, 60 ms |
| `ui:deny` | Dull wooden thud | Low sine + filtered noise, 120 ms |
| `pickup:saltglass` | Glassy chime | Two sine partials, fast decay, 250 ms |
| `interact:empty` | Quiet stone tap | Band-passed noise burst, 80 ms |
| `footstep:stone` | Muffled step | Short low-passed noise burst, slight random pitch |
| `bell:toll` | Distant signal bell | Two detuned sine partials with long decay, 1.5–2 s |
| `combat:swing` | Generic weapon whoosh | Band-passed noise sweep, slight random pitch |
| `combat:hit` | Generic impact | Low sine drop plus low-passed noise thud |
| `combat:block` | Generic parry/clank | Two short triangle partials |
| `combat:fall` | Generic collapse | Descending low sine plus soft noise |

Combat sounds are intentionally weapon-agnostic so future weapons and spells share one vocabulary. All events are defined in `src/audio/specs.ts`; `ui:*`, `pickup:saltglass`, `interact:empty`, and `footstep:stone` are wired into the slice, while `bell:toll` and the `combat:*` events are ready for combat and scene cues. `N` toggles mute and the HUD shows `Sound on` / `Sound off`.

Each effect is a few lines of node creation, envelope ramps, `start()`, and `stop()`. No audio assets required.

### Very basic music and ambience

Keep it minimal and dark/restrained:

- One sparse looping bed (for example 8 bars at 60–72 BPM): a low drone (`sine`/`triangle`), a slow bell-like motif (decaying sine partials), and occasional filtered noise swells.
- Use a **lookahead scheduler**: a timer checks every ~25 ms and schedules notes up to ~0.1 s ahead using `AudioContext.currentTime`. Never rely on `setInterval` alone for note timing.
- Compose the note pattern as plain data in TypeScript, for example `{ time, freq, duration, gain }[]`; all original melodies, no borrowed themes.
- Keep music and ambience on separate gain buses so the player can mute independently later.
- Optional later polish: low-pass filter for night scenes, slower tempo at dusk, one extra percussion tick. Do not expand beyond one bed for the alpha.

### If we want to use MIDI for authoring

It is optional, not a runtime dependency:

1. Compose a short motif in any free MIDI-capable tool (DAW, notation app, or a simple piano-roll editor).
2. Export a `.mid` file.
3. Convert it once offline into a tiny JSON/TypeScript note list (or parse it in a small script) and commit only the note data.
4. Play those notes with the Web Audio engine above.

This gives MIDI's authoring convenience without asking the browser to play MIDI files. If a library is ever preferred, `Tone.js` is the common general-purpose choice, and tiny libraries like `TinyMusic` or `ZzFX` show simple patterns; neither is necessary for the alpha's handful of sounds.

## Verification ideas (when implemented)

- BDD: game loads and runs with no console autoplay warnings before and after the first key press.
- BDD/unit: audio engine degrades silently when `AudioContext` is unavailable.
- Manual: mute toggles immediately without reload; no clipping at default volumes.
- Playtest: one-shot nodes clean up; repeated footsteps do not accumulate runaway gain.

## Sources

- MIDI Association, "The State of MIDI 2.0: High-Resolution Performance and the Rise of Profiles — Update Feb, 2026": https://midi.org/the-state-of-midi-2-0-high-resolution-performance-and-the-rise-of-profiles-update-feb-2026
- MDN, "Advanced techniques: Creating and sequencing audio" (Web Audio API): https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Advanced_techniques
- MDN, Web MIDI API: https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API
- Can I use, Web MIDI: https://caniuse.com/midi
- Chris Wilson, "A Tale of Two Clocks" (Web Audio scheduling): https://web.dev/articles/audio-scheduling
