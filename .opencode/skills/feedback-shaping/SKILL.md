---
name: Feedback shaping
description: Turn vague or subjective feedback ("the HUD should feel fuller", "combat feels floaty", "it's too dark") into concrete, checkable work by showing the current state, asking a few numbered questions with visible options, and optionally comparing variants. Use for /feedback, and in /groom or /idea whenever an idea describes a feeling rather than a change.
---

# Feedback shaping

## Why

Feel feedback is the most valuable input a human gives and the easiest to
misread. "Fuller" can mean heavier, denser, livelier, or bigger; building
the wrong one wastes a full cycle. Shape first, then build.

## Steps

1. **Restate** the feedback in one line and name the area (HUD, viewport,
   combat feel, movement, audio, map/pack overlays, text/tone).
2. **Triage:** a bug or a precise change ("portraits 20% bigger") needs no
   shaping; send it to `/idea` or straight to a tracker item. Only shape
   feedback that describes a *feeling*.
3. **Show the current state:** `node scripts/snap.mjs --view <game|map|pack|all>`
   and give the human the PNG paths (they can open them with `code <file>`).
   Look at the images yourself if you can read images.
4. **Ask at most 3 numbered questions**, each with 3–5 options from the bank
   below. Every option must describe something *visible or audible*, not
   implementation. Allow several picks and "other". Always include one
   question about **what must stay as it is**.
5. **Offer to compare (optional):** for anything visual, offer two or three
   variants side by side: `ui` builds them behind a URL flag (`?look=a`,
   `?look=b`) without changing the default, then
   `node scripts/snap.mjs --query look=a --label a` (and b). The human picks
   by number; the losing variants are deleted before anything is committed.
6. **Write it down** as tracker item(s) with a concrete **Done when** built
   from the chosen options (e.g. "party strip has a carved brass frame on all
   edges; portraits breathe subtly at idle; viewport unchanged"), plus
   `sign-off: visual`. Record the human's own words in the item's Links.
7. **Close the loop:** items marked `sign-off: visual` are not set to `done`
   until the human has approved a before/after `snap.mjs` pair.

## Question bank (adapt; never ask all of them)

**HUD / UI "fuller, richer, more alive"**
1. Frame weight: a carved stone or brass frame wrapping the viewport and strip
2. Density: more always-visible info (bars, conditions, quick slots, compass)
3. Life: subtle motion (idle portraits, torch flicker on the frame, hit shake)
4. Scale: the HUD takes a bigger share of the screen
5. Material and light: textured panels, inner shadows, day/night tint on the UI

**HUD "cleaner, less cluttered"**: hide until needed · group into one panel
· shrink labels to icons with key hints · lower contrast of inactive parts

**Combat / movement "floaty, weak, unsatisfying"**
1. Impact: screen shake, hit flash, brief pause on hit
2. Sound: heavier hit and step sounds
3. Timing: faster or slower attack and step rhythm
4. Enemy reaction: stagger, knock-back, death animation
5. Feedback text: damage numbers or log lines

**Atmosphere "too dark, too flat, not moody enough"**: fog and depth fade
· light sources and falloff · color temperature · ambient sound bed ·
texture detail on walls and floor

**Always ask**: "What must stay exactly as it is?" and, if useful, "Which
screen should change first?"

## Guardrails

- Keep the project direction: viewport-first, keyboard-first, dark and
  restrained, original (ADR 0008, `game-ui-ux`, `game-feel`,
  `content-originality`). Do not offer options that copy Ishar 2's look.
- Decide technical details yourself; ask only about what the player sees,
  hears, or feels.
- Accessibility is not optional: never let a "fuller" look reduce contrast
  or readability, or put meaning in color alone.
