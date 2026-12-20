# 0008: Original viewport-first UI inspired by Ishar 2 conventions

- Date: 2026-12-20
- Status: Accepted

## Context

The reference game, *Ishar 2: Messengers of Doom*, frames a large first-person view with persistent party portraits, a compact action set, a small compass, and map/inventory access without leaving the view. Arborea wants those genre conventions while keeping its interface keyboard-first, accessible, and visually original. See `docs/research/ishar2-ui.md`.

## Decision

We will build the HUD as DOM/CSS overlays on top of the canvas, using Arborea's own dark iron, salt-stained brass, tide-glass, and bell motifs: a bottom five-slot party strip, a compact right-side command rail, a top area/compass/time line, and map and pack overlays that pause movement. Every pointer action has a keyboard path, and status is never conveyed by colour alone.

## Consequences

### Positive

- Accessible focus states, labels, and live-region messages come from native DOM controls.
- Renderer stays free of HUD code and UI can update only on state changes.
- Clear separation from Ishar 2's specific panel art, iconography, fonts, and mouse-only scheme.

### Negative

- Two visual systems (pixel-art sprites and CSS panels) must share the same palette to feel unified.
- Overlay and focus management add state beyond the canvas renderer.

## Alternatives considered

- Drawing the HUD inside the canvas — pixel-perfect and retro, but poor accessibility, focus handling, and text rendering; rejected.
- Copying Ishar 2's panel layout and icon style — faster to imitate, but risks copied trade dress and inherits mouse-only weaknesses; rejected.

## Validation

The Saltwatch slice must pass Gherkin scenarios for the party strip, compass, command rail, map pause, and pack overlay at 1280×720 and after resize. Revisit if DOM overlays hurt frame rate or obscure the viewport on small screens.
