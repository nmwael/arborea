# ADR 0026: Islands are data; one code path for every island

- Status: accepted
- Date: 2026-12-27

## Context

`src/main.ts` hard-coded Saltwatch (about 60 mentions): `textures/saltwatch-*.png` paths, `startsWith("saltwatch.")` sprite
filters and per-island branches. A new island meant editing TypeScript. The same task was given to the opencode, AI SDK and Pi
runtimes as a comparison; the Pi result was adopted.

## Decision

Every island is `src/content/islands/<id>.json`. Besides the map, enemies, sprites and pickup, it has an `assets` block:
`spritePrefix` and `textures` (`wall`, `floor`, `sky`, `wallVariants`, `floorVariants`, `floorWetVariants`, and per-map-character
`wallTiles` / `floorTiles`). `main.ts` and the loaders read only the active island's data (selected by `?island=<id>`,
default Saltwatch). `src/content/islandValidator.ts` validates the shape, including that enemy sprite ids start with the island's
`spritePrefix`. `tests/content/islands.test.ts` fails if any TypeScript outside `src/content/` (except the music registry
`src/audio/scores.ts`) mentions an island id. The companion registry moved to `src/content/companions.ts`.

## Consequences

- Adding or restyling an island is a JSON file plus assets; no TypeScript edit.
- Thornhollow and Emberfall declare their own blocks but point at Saltwatch textures until their art exists.
- Not yet data-driven: island music (`src/audio/scores.ts`) is keyed by island name and not selected from the JSON.
- Not verified at the pixel level: the BDD gate passed, but nobody compared Saltwatch renders before and after.
