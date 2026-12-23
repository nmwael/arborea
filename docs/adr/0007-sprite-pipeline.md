# 0007: Sprite creation pipeline and atlas format

- Date: 2026-12-20
- Status: Accepted, amended by ADR-0017 (GPU-generated sprites and textures through fixed recipes)

## Context

The Canvas 2D raycaster has no textures or sprites yet. We need original billboard sprites (enemies, pickups, props) and UI art that stay cohesive with the dark, restrained Vesper Chain tone, remain fully original rather than copied from *Ishar 2*, and fit a small browser project with no existing art toolchain. See `docs/research/sprite-pipeline.md`.

## Decision

We will author sprites as original pixel art on a shared 32-colour palette and export them through a repeatable script into one PNG atlas plus Aseprite-compatible JSON in `public/sprites/`. Simple props and slice placeholders may be generated procedurally by the export script; AI image generation is limited to internal concepts and never shipped raw. Runtime code loads the atlas asynchronously and renders billboards with a per-column z-buffer, floor anchoring, depth sorting, and nearest-neighbour scaling.

## Consequences

### Positive

- One image request and one typed manifest at runtime; works with Canvas 2D `drawImage`.
- Reproducible, diffable sprite sources and deterministic exports without paid tools.
- Shared palette and fixed canvas sizes keep mixed hand/procedural assets coherent.
- Provenance registry makes originality and licensing auditable.

### Negative

- Pixel art authored as script code is cruder than hand-painted art for organic characters.
- The export script must be maintained when new sprite classes or animation tags are added.
- No directional views, per-sprite lighting, or portrait sheets until a later slice.

## Alternatives considered

- Raw AI-generated sprite sheets — inconsistent frames, fake pixel grids, and unclear human authorship; rejected for shipped assets.
- Individual loose PNGs loaded per sprite — simpler per file, but more requests and no shared animation metadata; rejected.
- Blender low-poly pre-rendered sheets — strong consistency, but a heavy new toolchain; deferred as noted in earlier research.

## Validation

The first Saltwatch slice must load the atlas in the browser, show the wretch with correct scale and occlusion, and pass the Gherkin sprite scenarios and atlas unit test. Revisit if sprite count outgrows a 256×256 atlas or hand/procedural quality becomes the bottleneck.
