# Creatures

The things that stalk the Vesper Chain. All original.

## Saltwatch

### The wretch

> *Bells ring from towers that no longer stand.*

A bell-headed figure that stands where a keeper once stood, in the drowned signal room. It does not chase. It keeps the signal: when the party passes, it rings once, soft, from where its head should be. Harmless at a distance. Fatal at arm's length. The old keepers' tale says it is still waiting for relief that will not come.

- **Reach:** melee
- **Behavior:** stationary signaler; punishes close approach

### The drowned

Waterlogged figure of the tide-pools. Something watches from the deeper pools.

### Tide-husk

A salt-crusted remnant left behind when the tide recedes.

### Brine-crawler

Scuttles along the wet stones between beacon stumps.

## Emberfall

### Devil of Timanfaya

A volcanic stalker of the glass stair. The mountain keeps its own slow heartbeat, and so does it.

## Design note

Creatures are data: each island defines its own enemies in `src/content/islands/<id>.json`. Mobs carry an `id`, `name`, `hp`, `maxHp`, `spriteId`, and `meleeReach`. Sprite frames (idle / attack / hurt) come from a single candidate so each mob reads as one creature.

Mob sprites are generated through the GPU asset pipeline (`scripts/asset-recipes.py run group:mobs`) and palette-locked to `art/palette/arborea.gpl`.
