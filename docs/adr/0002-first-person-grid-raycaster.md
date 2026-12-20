# 0002: First-person grid raycaster in Canvas 2D

- Date: 2026-12-20
- Status: Accepted

## Context

The target experience is a first-person, grid-based dungeon crawl. The starter already contains a compact raycaster. We need a rendering approach that preserves the retro dungeon feel without requiring external art assets.

## Decision

We will render walls with a DDA-style grid raycaster in Canvas 2D, using the same tile grid for collision and visibility. Wall height uses perpendicular-distance correction to avoid fisheye distortion. Renderer code will live in `src/render/**` and be integrated by the director.

## Consequences

### Positive

- Authentic retro first-person dungeon look.
- Maps remain simple data, easy for the level agent to author.
- No external textures required for the first slice.

### Negative

- Sloped floors, arbitrary geometry, and true 3D sprites are awkward.
- Naive ray loops can allocate or thrash; performance discipline is required.

## Alternatives considered

- WebGL/Three.js — better 3D, but a much larger first step.
- Tiled top-down view — simpler, but loses the Ishar 2-inspired first-person framing.

## Validation

Revisit if the game needs multi-level geometry, textured walls, or GPU lighting beyond simple shading.
