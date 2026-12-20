# 0001: Vite + TypeScript + Canvas 2D starter

- Date: 2026-12-20
- Status: Accepted

## Context

Arborea is a browser-only dungeon crawler inspired by *Ishar 2: Messenger of Doom*. The workspace started empty. We need fast iteration inside a Zed devcontainer, straightforward testing, and a static build with no server-side component.

## Decision

We will use Vite with TypeScript and the Canvas 2D API for the initial playable slice. Vitest covers pure logic and Playwright covers browser smoke tests. No UI framework or 3D engine is introduced yet.

## Consequences

### Positive

- Very fast dev server and production build.
- Static output that can be hosted anywhere.
- Low dependency count and easy debugging in a container.

### Negative

- DOM UI must be built manually.
- Canvas 2D limits true 3D effects; a WebGL migration would need a new ADR.

## Alternatives considered

- React/Three.js — more power, but heavier setup and slower iteration for a grid dungeon prototype.
- Plain JavaScript — less safety for game state and data schemas.

## Validation

Revisit if rendering demands WebGL features or UI complexity justifies a component framework.
