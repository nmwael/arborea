---
name: Game feel
description: Add bounded game juice such as hit-stop, trauma shake, easing, squash and stretch, and knockback. Use when an action feels flat or unresponsive.
---

# Game feel

## When to use

Use this skill for combat hits, spell casts, movement feedback, pickups, or menu transitions that need more responsiveness without changing rules.

## Steps

1. Identify the exact event and the player-facing emotion: impact, weight, danger, reward.
2. Choose at most two effects from: hit-stop, trauma-based shake, eased interpolation, squash/stretch, knockback, brief flash.
3. Put tunable values in a small constants object near the owning module.
4. Drive all timing from delta time; never use fixed frame counts.
5. Bound shake and flash so they never obscure the HUD or cause discomfort. Respect reduced-motion preferences when available.
6. Keep effects cosmetic: do not silently change collision, damage, or game state.
7. Ask `qa` to capture a before/after smoke test when the change is visible.

## Success criteria

- Effect is visible in a short play session.
- Values are tunable without digging through logic.
- No frame-rate dependence or added allocations per frame.
- Game rules remain unchanged.
