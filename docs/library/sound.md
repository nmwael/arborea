# Sound best practices — Arborea

Date: 2026-12-24

Status: drafted

Advice for the sound designer persona. Covers Web Audio API, SFX/ambience/music, autoplay, mix, and mute. Owns `src/audio/**`, `public/audio/**`.

## TL;DR

- Web Audio API graph: `AudioContext` → sources (`OscillatorNode`, `AudioBufferSourceNode`) → effects (`BiquadFilterNode`, `GainNode`, `ConvolverNode`, `PannerNode`) → `destination`.
- Create/resume the `AudioContext` from inside a user gesture; if suspended, call `resume()` on first interaction. Never auto-start audio before the player presses a key.
- One master gain with separate `sfx`, `ambience`, and `music` buses; each bus is its own `GainNode` so volume and mute can act independently.
- Synthesize everything at runtime: oscillators, filtered noise, gain envelopes. Zero audio files, zero runtime dependencies, no licensed samples.
- Use `AudioParam` scheduling methods (`setValueAtTime`, `linearRampToValueAtTime`, `exponentialRampToValueAtTime`) for timed changes; only use `.value` when no scheduling is needed.
- Keep a small named event vocabulary (`ui:confirm`, `pickup:saltglass`, `combat:hit`, …) in `src/audio/specs.ts`; `src/main.ts` calls event names, `src/audio/` owns the typed engine.
- Stop and disconnect short-lived nodes after playback; keep the ambience/music graph minimal.
- Lookahead scheduler for music: a timer checks every ~25 ms and schedules notes ~0.1 s ahead using `AudioContext.currentTime`; never rely on `setInterval` alone for note timing.
- Mute is a real toggle: `N` key, HUD chip shows `Sound on` / `Sound off` as text, `role="switch"` with `aria-label`; mute leaves scores running silently at gain 0.
- Degrade silently: if Web Audio is unavailable or fails, the game still runs with no console errors.

## Architecture

| Rule | Detail | Reasoning |
|---|---|---|
| One master gain with buses | `AudioContext.destination` ← master `GainNode` ← three buses (`sfx`, `ambience`, `music`). Each bus is its own `GainNode` with its own default volume (`sfx: 1`, `ambience: 0.7`, `music: 0.7`, `master: 0.9`). | Independent volume/mute per role keeps dialogue-like cues audible under the bed, and lets the player turn music down without silencing footsteps. |
| Lazy context | Create the `AudioContext` lazily; do not create it at module load. Unlock/resume on the first key press or click. | Browsers suspend contexts created outside a user gesture; creating early wastes resources and can throw. |
| Event-driven | `src/main.ts` calls event names (`play("footstep:stone")`); `src/audio/` owns the typed audio engine (`createAudioEngine()`). | Separation of concerns: gameplay knows *what* happened, audio knows *how* to synthesize it. |
| Short-lived node cleanup | Every one-shot (SFX tone, score note) disconnects its oscillator/gain/source in `onended`; long-lived beds (ambience, score loop) stay alive and are released explicitly. | Prevents leaked `AudioNode`s and runaway gain from repeated footsteps or combat hits. |
| Preferences in memory | `setMuted(boolean)` and `setVolume(bus, value)`; keep preferences in memory for now. | No persistence layer yet; defaults are restored on reload via the in-memory defaults table. |
| Typed boundaries | `AudioBus = "master" \| "sfx" \| "ambience" \| "music"`; `AudioEventName` is a union of literal strings from `AUDIO_EVENTS`. | Typing prevents invalid bus names and misspelled events at compile time. |

### Graph sketch

```
AudioContext.destination
  └─ master GainNode (default 0.9)
       ├─ sfx GainNode (default 1)      ← one-shots: ui, pickup, footstep, combat
       ├─ ambience GainNode (default 0.7) ← low drones + hush, loops
       └─ music GainNode (default 0.7)  ← scores: intro, exploration, combat, death, victory
```

### Anti-example: what not to do

```ts
// BAD: creates the context at module load, before any user gesture
const ctx = new AudioContext(); // throws or stays suspended on many browsers

// BAD: muting by setting master gain .value directly mid-schedule
master.gain.value = 0; // overrides scheduled ramps, causes clicks

// BAD: leaking one-shot nodes
const osc = ctx.createOscillator();
// never calls osc.disconnect() or sets onended
```

## SFX

### Rules

| Rule | Detail | Reasoning / anti-example |
|---|---|---|
| Procedural, no files | Synthesize effects from oscillators, filtered noise, and gain envelopes — zero audio files, zero dependencies, fully original. | Shipping `.wav`/`.ogg` adds assets, licensing/provenance tracking, and download size. |
| Envelope ramps | Use `AudioParam` ramps (`setValueAtTime`, `linearRampToValueAtTime`, `exponentialRampToValueAtTime`) for attack/release envelopes. Start near `0.0001` (not `0`, which is `-Infinity` dB) and ramp to silence. | Setting `.value` directly on a gain that has scheduled ramps overwrites them and can cause audible clicks. |
| Attack/release shape | Attack ramps over ~5–12 ms; release uses `exponentialRampToValueAtTime` to `0.0001` over the decay tail, then `stop()` and `disconnect()` in `onended`. | Linear ramps to exact `0` hit `-Infinity` dB and can produce discontinuities; exponential ramps approach silence smoothly. |
| Pitch variation | `randomPitch` spread (±fraction) applied multiplicatively to oscillator frequency and filter frequency per event playback. | Repeated identical footsteps sound robotic; slight pitch drift makes them feel like physical impacts. |
| Event vocabulary | Keep a small named event set defined in `src/audio/specs.ts`: `ui:confirm`, `ui:deny`, `pickup:saltglass`, `interact:empty`, `footstep:stone`, `bell:toll`, `combat:swing`, `combat:hit`, `combat:block`, `combat:fall`. | A fixed vocabulary keeps sound design intentional and makes events unit-testable. |
| Combat-agnostic | Combat sounds are weapon-agnostic so future weapons and spells share one vocabulary. | Tying `combat:hit` to a specific sword forces new assets for every weapon; a generic impact works everywhere. |
| Degrade silently per event | Each `scheduleTone` / `scheduleNoise` wraps node creation in try/catch; on failure the event is dropped without console output. | A single malformed spec must not silence the whole game or crash the frame loop. |

### Event vocabulary specs

| Event | Synthesis sketch | Notes |
|---|---|---|
| `ui:confirm` | Short triangle/sine blip, 560→480 Hz, ~90 ms, gain 0.22 | Positive feedback for menu selection |
| `ui:deny` | Low sine drop 150→110 Hz + filtered noise burst, ~140 ms, low-pass 420 Hz | Negative feedback for invalid actions |
| `pickup:saltglass` | Two sine partials (880 Hz + 1318.5 Hz detuned +4), fast decay, ~260 ms | Glassy chime for item pickup |
| `interact:empty` | Band-passed noise burst, ~80 ms, band-pass 900 Hz Q 1.2 | Quiet stone tap for empty interactions |
| `footstep:stone` | Low-passed noise burst, ~90 ms, low-pass 520 Hz Q 0.7, random pitch ±10% | Muffled step; pitch drift per footfall |
| `bell:toll` | Three detuned sine partials (196 / 294 / 587.3 Hz), long decay 0.9–1.8 s | Distant signal bell for scene cues |
| `combat:swing` | Band-passed noise sweep, ~160 ms, band-pass 700 Hz Q 0.9, random pitch ±12% | Generic weapon whoosh |
| `combat:hit` | Low sine drop 110→70 Hz + low-passed noise thud, ~120 ms | Generic impact |
| `combat:block` | Two short triangle partials (420 + 630 Hz detuned +8), ~120 ms | Generic parry/clank |
| `combat:fall` | Descending low sine 160→55 Hz + low-passed noise, ~200 ms | Generic collapse |

All specs are data in `src/audio/specs.ts` (`EVENT_SPECS`), typed as `AudioEventSpec` (`tones: ToneSpec[]`, optional `noise: NoiseSpec`, optional `randomPitch`). A tone is `{ wave, frequency, endFrequency?, duration, gain, detune? }`; a noise is `{ duration, gain, filter: { type, frequency, q } }`.

### Anti-example: SFX scheduling

```ts
// BAD: scheduling with Date.now() instead of AudioContext.currentTime
const now = Date.now() / 1000;
osc.frequency.setValueAtTime(440, now); // wrong clock; drifts from the audio thread

// BAD: no release ramp, hard stop
osc.stop(now + 0.1); // can click at the cutoff

// GOOD
const now = ctx.currentTime;
gain.gain.setValueAtTime(0.0001, now);
gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
osc.stop(now + 0.11);
osc.onended = () => { osc.disconnect(); gain.disconnect(); };
```

## Ambience & music

### Rules

| Rule | Detail | Reasoning |
|---|---|---|
| One sparse looping bed | 8 bars at 60–72 BPM: low drone (sine/triangle), slow bell-like motif (decaying sine partials), occasional filtered noise swells. | Dark, restrained, coastal tone; does not compete with SFX for attention. |
| Lookahead scheduler | A timer checks every ~25 ms and schedules notes up to ~0.1 s ahead using `AudioContext.currentTime`; never rely on `setInterval` alone for note timing. | `setInterval` drifts under tab throttling; scheduling ahead on the audio clock keeps note onsets sample-accurate. |
| Note data as plain data | Compose the pattern as TypeScript data `{ beat, midi, duration, instrument, gain? }[]`; all original melodies, no borrowed themes. | Data-driven scores are easy to test, transpose, and chain without re-synthesizing. |
| Separate buses | Music and ambience on separate gain buses for independent mute/volume. | The player can silence music while keeping the ambience bed (or vice versa). |
| Beat-to-second conversion | `beatSeconds = 60 / bpm`; absolute schedule time = `startTime + note.beat * beatSeconds`. | Keeps scores tempo-independent; changing BPM rescales the whole score. |
| Loop boundary handling | Loops schedule the next iteration ~200 ms before the boundary so the seam is exact; one-shots with `next` crossfade into their successor at the boundary. | Seamless repetition and clean transitions between intro → exploration and victory → exploration. |
| Mute leaves score running | Mute sets master gain to 0 via a 50 ms ramp; the score keeps scheduling silently; unmute restores without restarting. | No gap or restart when the player toggles mute mid-cue. |

### Lookahead scheduler contract

The scheduler is the engine's internal timing loop, not a per-game-frame system:

1. A `setTimeout`-driven timer fires roughly every 25 ms.
2. On each tick it computes `now = AudioContext.currentTime` and a lookahead horizon `now + 0.1` s.
3. Any note whose scheduled time falls inside `[now, now + 0.1]` is created and started now.
4. The next timer is re-armed for the next interval.
5. When a score stops or the engine is disposed, pending timers are cleared and scheduled sources are released via `onended` disconnect.

Anti-example: scheduling a whole score with a single `setInterval(…, 1000 / bpm)` — the interval drifts under load, notes bunch up, and there is no way to reschedule a single note without restarting everything.

### Scores (from `src/audio/scores.ts`)

Five core scores plus island transition cues, all original, synthesized from `SCORE_INSTRUMENTS`:

| Score | Title | Mood | Form | BPM | Bars | Leads |
|---|---|---|---|---|---|---|
| `intro` | The Vesper Chain | Title cue, sparse and windswept | One-shot → `exploration` | 66 | 6 | Whistle motif, guitar swell |
| `exploration` | Salt on the Wind | Outdoor walk, lonesome but moving | Loop | 84 | 8 | Whistle melody, guitar riff |
| `combat` | The Bell Answers | Tense, galloping | Loop | 112 | 8 | Trumpet figure, guitar stabs, drums |
| `death` | The Tide Goes Out | Somber, final | One-shot | 66 | 4 | Solo whistle dirge, one thump |
| `victory` | The Bell Holds | Brief, warm resolution | One-shot → `exploration` | 96 | 4 | Trumpet fanfare, guitar chords |

Island transition cues (`saltwatch`, `thornhollow`, `emberfall`, `stillmere`, `bonegate`, `glassharbor`, `mournhaven`, `briarwick`, `highmarch`, `lumenfall`) are short non-looping scores with `next`-less, single-play form; they follow the same `ScoreDef` shape (`id`, `title`, `description`, `bpm`, `beatsPerBar`, `bars`, `loop`, `notes`).

The **Vesper motif** (D–F–G–A, answered by F–D–G–A and C–A–D) ties the cues together: whistle in intro/exploration/death, trumpet in combat/victory. All titles, motifs, and note data are original.

### Instrument table

| Instrument | Synthesis | Role |
|---|---|---|
| `whistle` | Sine fundamental + soft upper partials (2.02×, 3.01×) + band-passed breath noise (2600 Hz Q 1.4) | Lonesome lead in intro, exploration, death |
| `trumpet` | Sawtooth + square + sine partials (detune −5) | Dramatic brass in combat and victory |
| `guitar` | Two detuned sawtooths + square (twangy beating, detune +5/−7/+9) | Electric guitar pitching in occasionally |
| `bass` | Sine + triangle sub (detune −5) | Foundation drone/walk |
| `drum` | Low-passed noise burst (140 Hz Q 0.7) | Kick/thump |
| `rattle` | Band-passed noise burst (1400 Hz Q 0.8) | Shaker/whip crack |

Each instrument defines `attack` (envelope rise time), `partials` (oscillator ratios/waves/gains), and optional `noise` (filtered noise burst). See `SCORE_INSTRUMENTS` in `src/audio/scores.ts`.

### Adaptive techniques (not yet in the alpha)

| Technique | What it is | Used in the alpha? |
|---|---|---|
| Vertical layering | Multiple stems play in sync; the game fades layers in/out to change intensity. | Not yet; the music bus could host stems later. |
| Horizontal resequencing | The game chooses which segment plays next at a safe boundary. | Partial: `intro` and `victory` chain into `exploration` via `next`. |
| Leitmotif | A short recurring melody tied to a place, person, or idea. | Yes: the Vesper motif (D–F–G–A). |
| Dynamic contrast | Quiet, sparse sections against full brass/percussion hits. | Yes: death is a solo whistle; combat is full drums, trumpet, and guitar. |

### Anti-example: music scheduling

```ts
// BAD: one setInterval per note, no lookahead
setInterval(() => playNote(note), note.beat * 1000); // drifts, no reschedule

// GOOD (engine-internal): check every ~25 ms, schedule into [now, now + 0.1]
// on AudioContext.currentTime, re-arm the timer after each tick.
```

## Autoplay & user control

| Rule | Detail | Reasoning |
|---|---|---|
| User gesture unlock | Browsers keep the `AudioContext` suspended until a user gesture; create it lazily and call `resume()` on first interaction (key press or click). `unlock()` is idempotent and safe to call repeatedly. | Autoplay policy blocks context creation/start without a gesture; suspending is the browser's protection, not a bug. |
| Play/stop | Provide explicit play and stop controls (`startAmbience`, `stopAmbience`, `playScore`, `stopScore`). | The player must be able to silence the game at any time. |
| Volume/mute | `setMuted(boolean)` ramps master gain over ~50 ms; `setVolume(bus, value)` clamps to [0, 1]. `N` toggles mute; HUD shows `Sound on` / `Sound off` as text. | Mute is immediate and audible; volume changes per bus without reloading. |
| ARIA | Use `role="switch"` for mute toggles; label buttons with `aria-label`; announce state in text, not colour alone. | Screen-reader users need the on/off state programmatically and in words. |
| `.value` vs scheduling | Only use `AudioParam.value` when no scheduling is needed (e.g. initial bus setup); use `setValueAtTime` / ramps for timed changes (mute fade, volume rides). | `.value` overwrites pending scheduled events; ramps preserve the automation timeline. |
| Mute persists in memory | `muted` is an in-memory boolean; unmute restores the previous bus volumes without restarting scores. | No persistence layer yet; defaults apply on reload. |

### Autoplay anti-example

```ts
// BAD: starting music on page load
window.addEventListener("DOMContentLoaded", () => {
  engine.playScore("intro"); // context suspended → silent or throws
});

// GOOD: unlock on first key press, then start
window.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" || ev.key === " ") {
    engine.unlock();
    engine.playScore("intro");
  }
});
```

## Cross-browser & degradation

| Rule | Detail | Reasoning |
|---|---|---|
| Degrade silently | If Web Audio is unavailable or fails, the game still runs with no console errors. Every node-creation path is wrapped in try/catch; `play()`/`playScore()` become no-ops when unsupported. | Audio is enhancement, not core gameplay; a browser without Web Audio must not break. |
| Support probe | `detectSupport()` checks `AudioContext` and the legacy `webkitAudioContext`; `createAudioEngine()` accepts a `contextFactory` so tests can inject a fake context. | Lets the engine run under happy-dom/Vitest and lets tests verify graceful degradation. |
| Standardized-audio-context | The `standardized-audio-context` npm package smooths context creation across browsers; optional, not required for the alpha. | Reduces vendor-prefix and `state` handling boilerplate. |
| Optional libraries | howler.js / Tone.js are optional cross-browser helpers; neither is required for the alpha's handful of sounds. Defer until music complexity grows beyond one bed and five scores. | Keeps the bundle tiny and avoids a runtime dependency for procedural synthesis. |
| Legacy `webkitAudioContext` | The engine falls back to `webkitAudioContext` when `AudioContext` is undefined, and treats any creation failure as unsupported. | Safari and older Chromium-based browsers historically needed the prefixed constructor. |

## Arborea conventions

- `src/audio/` owns a small typed audio engine; `src/main.ts` calls event names.
- `src/audio/engine.ts` exposes `createAudioEngine()` with `unlock`, `play`, `setMuted`, `isMuted`, `setVolume`, `startAmbience`, `stopAmbience`, `playScore`, `playIslandScore`, `stopScore`, `dispose`, and `snapshot`.
- `src/audio/specs.ts` holds the typed SFX event vocabulary (`AudioEventName`, `ToneSpec`, `NoiseSpec`, `EVENT_SPECS`, `clampVolume`).
- `src/audio/scores.ts` holds the score data (`SCORE_SPECS`, `SCORE_INSTRUMENTS`, `ScoreDef`, `ScoreNote`, `midiToFrequency`, `scoreDurationSeconds`).
- `src/main.ts` wires input (`N` for mute, first key press for unlock) to engine calls; the HUD chip shows mute state as text.
- All events are original: `ui:*`, `pickup:saltglass`, `interact:empty`, `footstep:stone`, `bell:toll`, `combat:*` — no borrowed themes or named *Ishar 2* sounds.
- 8-bit Amiga-style audio palette; no external samples for the first pass.
- No *Ishar 2* music, SFX, or asset names.
- No `.mid` files or audio assets are shipped. MIDI remains optional as an offline authoring format only.
- Gate before commit: `npm test`, `npm run test:bdd`, `npm run build` all green; never a red tree.

## Sources

- [MDN — Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [MDN — Web Audio API Best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
- [MDN — Autoplay guide for media and Web Audio](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
- [Arborea research — Audio basics research](docs/research/audio-basics.md) (repo-internal)
- [Arborea research — Music research](docs/research/music.md) (repo-internal)
- [Arborea ADR 0011 — Procedural Web Audio for sound and music](docs/adr/0011-procedural-web-audio.md) (repo-internal)
- [Arborea ADR 0012 — Procedural music scores with a Morricone palette](docs/adr/0012-procedural-music-scores.md) (repo-internal)
- [Arborea AGENTS.md — ownership rules](AGENTS.md) (repo-internal)
