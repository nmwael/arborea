# First Attack — Slot-based Combat (Ishar-style Feel)

Status: planned. This plan reevaluates the current hard-coded Attack
command and replaces it with a slot-based combat system inspired by
the Ishar 2 feel — weapon or spell slot → attack on realtime tick.

## Current State

- **HUD** has 5 buttons: Interact, Attack, First Aid, Map, Pack.
- **Attack** is a single action (Enter key / button click). It hits
  the nearest alive enemy for 10 damage. No weapon/spell slot logic.
- **Realtime tick**: enemies strike `damageIntervalSeconds` (every 3 s)
  when in reach. The frame loop drives this via `update()`.
- No weapon slots, no spell slots, no mana/cooldown system.

## Goal

Replace the single hardcoded Attack with a slot-based combat interface
inspired by the Ishar 2 approach:

- **Attack slots** in the command rail — one for the starting
  weapon, one for the starting attack spell. Each slot is clickable
  and keyboard-accessible (same as existing buttons).
- **Realtime tick** stays: enemies keep striking on their own
  intervals. The attack slots are the player's side of the system.

## Decision: Slots and Realtime Tick

1. **Combat slots in the command rail** — replace the single "Attack"
   button with two slots:
   - **Weapon slot** (Enter key) — uses the current weapon; if the
     party member wields no weapon, falls back to a basic strike.
   - **Attack spell** (e.g. E key) — casts a small damage spell if
     the slot is assigned.
   
   Layout:
   ```
   .command-rail
     [Interact]
     [Weapon: Enter]
     [Spell: E]
     [First Aid]
     [Map]
     [Pack]
   ```

2. **Combat still on realtime tick** — the player's action is instant
   on press; enemies still strike on their own timer. No cooldowns in
   this slice (deferred).

3. **First attack only** — one enemy in the Saltwatch slice, one
   weapon slot, one attack-spell slot. No combat queue, no cooldowns.

## What This Does NOT Include (cut list)

- Multiple weapon types or switching.
- Spell list or mana/resource system (attack spell uses fixed damage).
- Cooldowns or action queues.
- Enemy AI that moves toward the player (enemies are stationary).
- Damage numbers / hit feedback beyond the existing say() message.

## Decisions (to make in implementation)

| # | Decision | Recommendation |
|---|----------|----------------|
| 1 | Slot count | 2 slots: weapon + attack spell |
| 2 | Keyboard bindings | Enter = weapon, E = attack spell (extensible) |
| 3 | Damage model | Weapon = 12 base, Spell = 15 base (new, tuned) |
| 4 | Enemy behavior | unchanged — realtime tick on damageIntervalSeconds |
| 5 | Enemy hit feedback | existing audio + say() message + portrait effect |

## Out of Scope (deferred)

- Weapon/spell switching UI.
- Cooldowns or action cost.
- Real enemy AI (stationary enemies only).
- Damage formulas beyond flat amounts.

## Done Criteria

- Command rail shows weapon and spell slot buttons (visual + keyboard).
- Enter key triggers the weapon attack (replaces existing "attack" path).
- E key triggers the attack spell.
- Enemy realtime tick unchanged.
- BDD scenarios cover weapon slot and spell slot attacks.
- `npm test`, `npm run test:bdd`, `npm run build` green.

## Persona Sequence

1. **QA** — failing Gherkin scenarios (`e2e/features/combat-slots.feature`).
2. **Developer** — weapon/spell slot logic in `src/gameplay/` or
   `src/main.ts`.
3. **UI** — command rail layout in `index.html` + styles.
4. **Director** — wiring, CHANGELOG, ADR.
5. **QA** — full verification.
